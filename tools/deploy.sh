#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")/.."
fail() { printf '%s\n' "$1" >&2; exit 1; }
[[ -f .env ]] || fail 'Másold a .env.example fájlt .env néven, majd töltsd ki az SSH-adatokat.'

DEPLOY_HOST= DEPLOY_PORT=22 DEPLOY_USER= DEPLOY_DIR= DEPLOY_KEY=
DEPLOY_SSH_HOSTNAME= DEPLOY_SSH_HOST_KEY_ALIAS=
while IFS= read -r line || [[ -n "$line" ]]; do
    line=${line%$'\r'}
    [[ -z "$line" || "$line" == \#* ]] && continue
    key=${line%%=*}
    [[ "$line" == *=* ]] || fail 'A .env minden beállítása NÉV=érték alakú legyen.'
    case "$key" in
        DEPLOY_HOST|DEPLOY_PORT|DEPLOY_USER|DEPLOY_DIR|DEPLOY_KEY|DEPLOY_SSH_HOSTNAME|DEPLOY_SSH_HOST_KEY_ALIAS)
            printf -v "$key" '%s' "${line#*=}" ;;
        APP_URL|APP_DEBUG|APP_LOCAL_PROGRESS|APP_TIMEZONE|EXAM_AT|EXAM_LOCATION|STUDY_DAYS) ;;
        *) fail "Ismeretlen .env beállítás: $key" ;;
    esac
done < .env

[[ "$DEPLOY_HOST" =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]] || fail 'Add meg a DEPLOY_HOST kiszolgáló nevét.'
[[ "$DEPLOY_USER" =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]*$ ]] || fail 'Add meg a DEPLOY_USER SSH-felhasználót.'
[[ "$DEPLOY_PORT" =~ ^[0-9]{1,5}$ ]] && (( 10#$DEPLOY_PORT >= 1 && 10#$DEPLOY_PORT <= 65535 )) || fail 'Érvénytelen SSH-port.'
[[ "$DEPLOY_DIR" =~ ^(/[A-Za-z0-9_.-]+)+$ && "$DEPLOY_DIR/" != */../* && "$DEPLOY_DIR/" != */./* ]] || fail 'A DEPLOY_DIR abszolút szerverútvonal, záró perjel nélkül.'

ssh_options=(-p "$DEPLOY_PORT" -o BatchMode=yes -o StrictHostKeyChecking=yes -o ForwardAgent=no -o ConnectTimeout=7)
if [[ -n "$DEPLOY_SSH_HOSTNAME" ]]; then
    [[ "$DEPLOY_SSH_HOSTNAME" =~ ^[A-Za-z0-9][A-Za-z0-9.:-]*$ ]] || fail 'Érvénytelen közvetlen SSH-cím.'
    ssh_options+=(-o "HostName=$DEPLOY_SSH_HOSTNAME")
fi
if [[ -n "$DEPLOY_SSH_HOST_KEY_ALIAS" ]]; then
    [[ "$DEPLOY_SSH_HOST_KEY_ALIAS" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || fail 'Érvénytelen SSH szerverkulcsnév.'
    ssh_options+=(-o "HostKeyAlias=$DEPLOY_SSH_HOST_KEY_ALIAS")
fi
if [[ -n "$DEPLOY_KEY" ]]; then
    [[ "$DEPLOY_KEY" == /* && -f "$DEPLOY_KEY" ]] || fail 'A DEPLOY_KEY létező helyi kulcs abszolút útvonala legyen.'
    ssh_options+=(-i "$DEPLOY_KEY")
fi

mkdir -p build
upload_dir=$(mktemp -d "$PWD/build/.deploy.XXXXXXXX")
trap 'rm -rf -- "$upload_dir"' EXIT
bash tools/build-release.sh --production "$upload_dir"

remote_script=$(cat <<'REMOTE'
set -euo pipefail
umask 022
fail() { printf '%s\n' "$1" >&2; exit 1; }
home=$(cd -- "$HOME" && pwd -P)
parent=$(cd -- "$(dirname -- "$1")" && pwd -P)
target="$parent/$(basename -- "$1")"
[[ "$target" == "$home/"* && ! -L "$target" ]] || fail 'Az alkalmazás mappája az SSH-felhasználó saját könyvtárában legyen.'
lock="$target.deploy-lock"
mkdir -- "$lock" || fail 'Már folyamatban van egy telepítés.'
stage=''
cleanup() {
    if [[ -n "$stage" ]]; then
        if [[ -d "$stage/previous" && ! -e "$target" ]]; then
            mv -- "$stage/previous" "$target" || return
        fi
        rm -rf -- "$stage"
    fi
    rmdir -- "$lock"
}
trap cleanup EXIT

fresh=0
old_config="$target/public/.htaccess"
if [[ -e "$target" && ! -f "$target/.vadaszvizsga-release" ]]; then
    fresh=1
    [[ -d "$target" && ! -L "$target/public" && -z $(find "$target" -mindepth 1 ! -path "$target/public" ! -path "$old_config" \
        ! -path "$target/public/php.ini" ! -path "$target/public/user.ini" ! -path "$target/public/.user.ini" -print -quit) ]] ||
        fail 'A célmappában már más fájlok vannak. Adj meg egy külön mappát az alkalmazáshoz.'
fi
stage=$(mktemp -d "$parent/.vadaszvizsga-upload.XXXXXXXX")
cat > "$stage/package.tar.gz"
mkdir "$stage/next"
LC_ALL=C tar -xzf "$stage/package.tar.gz" -C "$stage/next"
[[ -f "$stage/next/.vadaszvizsga-release" && -f "$stage/next/.env.production" && -f "$stage/next/public/index.php" \
   && -f "$stage/next/public/.htaccess" && -s "$stage/next/data/catalog.json" && -d "$stage/next/research/downloads" \
   && -d "$stage/next/storage" ]] ||
    fail 'A feltöltött csomag hiányos.'
chmod 0750 "$stage/next/storage"
[[ -w "$stage/next/storage" ]] || fail 'A storage mappa nem írható a telepítőfióknak.'

if [[ -e "$old_config" || -L "$old_config" ]]; then
    [[ -f "$old_config" && ! -L "$old_config" ]] || fail 'Érvénytelen tárhelyi .htaccess fájl.'
    awk -v fresh="$fresh" '
        /^# php -- BEGIN cPanel-generated handler(,|[[:space:]]|$)/ { block = "handler" }
        /^# BEGIN cPanel-generated php ini directives(,|[[:space:]]|$)/ { block = "ini" }
        !block && fresh && NF { invalid = 1 }
        /^# php -- END cPanel-generated handler(,|[[:space:]]|$)/ && block == "handler" { block = "" }
        /^# END cPanel-generated php ini directives(,|[[:space:]]|$)/ && block == "ini" { block = "" }
        END { if (block || invalid) exit 1 }
    ' "$old_config" || fail 'A meglévő .htaccess egyedi vagy hiányos szabályokat tartalmaz.'
fi

for ini in php.ini user.ini .user.ini; do
    current="$target/public/$ini"
    if [[ -e "$current" || -L "$current" ]]; then
        [[ -f "$current" && ! -L "$current" ]] || fail 'Érvénytelen tárhelyi PHP-beállítás.'
        cp -p -- "$current" "$stage/next/public/$ini"
    fi
done

[[ ! -e "$target" ]] || mv -- "$target" "$stage/previous"
mv -- "$stage/next" "$target"
printf 'Telepítve. Dokumentumgyökér: %s/public\n' "$target"
REMOTE
)
quote() { local value=${1//\'/\'\\\'\'}; printf "'%s'" "$value"; }
ssh "${ssh_options[@]}" "$DEPLOY_USER@$DEPLOY_HOST" \
    "bash -c $(quote "$remote_script") -- $(quote "$DEPLOY_DIR")" < "$upload_dir/vadaszvizsga-elmelet-app-production.tar.gz"
