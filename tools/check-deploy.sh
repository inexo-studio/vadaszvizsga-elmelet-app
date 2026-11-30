#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")/.."

usage() {
    printf '%s\n' 'Használat: composer deploy:check -- https://vadaszvizsga.pelda.hu' >&2
    exit 2
}
[[ $# -eq 1 ]] || usage
site=${1%/}
[[ $site =~ ^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]+)?$ ]] || usage

request() {
    curl --disable --silent --show-error --proto '=http,https' \
        --connect-timeout 5 --max-time 12 "$@"
}

failed=0
check_redirect() {
    local origin=$1 path='/assets/deer.svg?redirect-check=1' headers status location
    if headers=$(request --head "$origin$path"); then
        status=$(awk '/^HTTP\// {status = $2; sub(/\r$/, "", status)} END {print status}' <<< "$headers")
        location=$(awk 'tolower($1) == "location:" {sub(/\r$/, "", $2); print $2}' <<< "$headers")
        if [[ $status == 308 && $location == "$site$path" ]]; then
            printf 'OK %s · HTTP 308\n' "$origin"
            return
        fi
    fi
    printf 'HIBA %s · a várt HTTPS-átirányítás hiányzik.\n' "$origin" >&2
    failed=1
}
check() {
    local path=$1 expected=$2 type=${3-} agent=${4:-Vadaszvizsga-Deploy-Check}
    local headers status content_type policy
    if ! headers=$(request --head --user-agent "$agent" "$site$path"); then
        printf 'HIBA %s · a HTTPS-kérés sikertelen.\n' "$path" >&2
        failed=1
        return
    fi
    status=$(awk '/^HTTP\// {status = $2; sub(/\r$/, "", status)} END {print status}' <<< "$headers")
    if [[ ! $status =~ ^($expected)$ ]]; then
        printf 'HIBA %s · %s · HTTP %s, várt %s.\n' "$path" "$agent" "${status:-ismeretlen}" "$expected" >&2
        failed=1
        return
    fi
    if [[ -n $type ]]; then
        content_type=$(awk '
            /^HTTP\// {type = ""}
            tolower($1) == "content-type:" {type = tolower($2); sub(/[;\r]+$/, "", type)}
            END {print type}
        ' <<< "$headers")
        if [[ ! $content_type =~ ^($type)$ ]]; then
            printf 'HIBA %s · Content-Type %s, várt %s.\n' "$path" "${content_type:-hiányzik}" "$type" >&2
            failed=1
            return
        fi
    fi
    policy=$(awk '
        /^HTTP\// {policy = ""}
        tolower($1) == "x-robots-tag:" {
            value = tolower(substr($0, index($0, ":") + 1))
            gsub(/[[:space:]]/, "", value)
            if (value !~ /^[[:alnum:]_-]+:/) policy = policy "," value
        }
        END {print policy ","}
    ' <<< "$headers")
    if [[ $policy != *,noindex,* || $policy != *,nofollow,* || $policy != *,noai,* || $policy != *,noimageai,* ]]; then
        printf 'HIBA %s · %s · hiányos X-Robots-Tag fejléc.\n' "$path" "$agent" >&2
        failed=1
        return
    fi
    printf 'OK %s · %s · HTTP %s\n' "$path" "$agent" "$status"
}

check_policy_content() {
    local path=$1 status
    if ! status=$(request --fail --max-filesize 65536 --user-agent Vadaszvizsga-Deploy-Check \
        --output "$policy_body" --write-out '%{http_code}' "$site$path"); then
        printf 'HIBA %s · a robotfájl letöltése sikertelen.\n' "$path" >&2
        failed=1
    elif [[ "$status" != 200 ]] || ! cmp -s -- "$policy_body" "public$path"; then
        printf 'HIBA %s · a kiszolgált fájl eltér a helyi robotfájltól vagy a várt HTTP 200 választól.\n' "$path" >&2
        failed=1
    else
        printf 'OK %s · a kiszolgált robotfájl tartalma egyezik.\n' "$path"
    fi
}

host=${site#https://}
check_redirect "http://$host"
check_redirect "http://www.$host"
check_redirect "https://www.$host"
check '/' '200' 'text/html'
check '/nem-letezo-oldal/' '404' 'text/html'
check '/assets/style.css' '200' 'text/css'
check '/assets/shell.js' '200' '(text|application)/(x-)?javascript'
check '/assets/app.js' '200' '(text|application)/(x-)?javascript'
check '/assets/deer.svg' '200' 'image/svg\+xml'
check '/assets/forest-hero.webp' '200' 'image/webp'
check '/assets/forest-hero-960.webp' '200' 'image/webp'
check '/assets/forest-hero-720.webp' '200' 'image/webp'
check '/assets/og-share.jpg' '200' 'image/jpeg'
for preview_agent in facebookexternalhit Twitterbot; do
    check '/' '200' 'text/html' "$preview_agent"
    check '/assets/og-share.jpg' '200' 'image/jpeg' "$preview_agent"
done
check '/photo.php?id=1' '200' 'image/jpeg'
check '/api.php' '405' 'application/json'
check '/robots.txt' '200' 'text/plain'
check '/llms.txt' '200' 'text/plain'
check '/' '403' '' 'GPTBot'
check '/assets/app.js' '403' '' 'ClaudeBot'
check '/storage/progress.sqlite' '403|404'
check '/node_modules/' '403|404'
check '/vendor/' '403|404'
check '/src/app.php' '403|404'
check '/data/catalog.json' '403|404'
check '/.env' '403|404'
check '/.env.example' '403|404'
check '/.env.production' '403|404'
check '/php.ini' '403|404'
check '/user.ini' '403|404'
check '/.user.ini' '403|404'
policy_body=$(mktemp)
trap 'rm -f -- "$policy_body"' EXIT
check_policy_content '/robots.txt'
check_policy_content '/llms.txt'
exit "$failed"
