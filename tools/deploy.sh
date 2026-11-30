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
activated=0

stash_current() {
    local name=$1
    if [[ -e "$target/$name" || -L "$target/$name" ]]; then
        mv -- "$target/$name" "$stage/previous/$name"
    fi
}

install_entry() {
    local entry=$1 name
    name=${entry##*/}
    stash_current "$name"
    : > "$stage/installed/$name"
    mv -- "$entry" "$target/$name"
}

restore_release() {
    local entry name
    for entry in "$stage/installed/public" "$stage/installed/"*; do
        [[ -f "$entry" ]] || continue
        name=${entry##*/}
        if [[ -e "$target/$name" || -L "$target/$name" ]]; then
            mv -- "$target/$name" "$stage/next/$name" || return 1
        fi
    done
    for entry in "$stage/previous/"*; do
        [[ ${entry##*/} != public ]] || continue
        mv -- "$entry" "$target/" || return 1
    done
    if [[ -e "$stage/previous/public" || -L "$stage/previous/public" ]]; then
        mv -- "$stage/previous/public" "$target/"
    fi
}

cleanup() {
    if [[ -n "$stage" ]]; then
        if [[ $activated == 0 && -d "$stage/installed" ]] && ! restore_release; then
            printf 'A kiadás visszaállítása megszakadt. A visszaállítható fájlok itt maradtak: %s\n' "$stage" >&2
            return 1
        fi
        rm -rf -- "$stage"
    fi
    rmdir -- "$lock"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

backup_progress() {
    local storage=$1 backup backup_root snapshot php_cli=php
    [[ -e "$storage/progress.sqlite" || -L "$storage/progress.sqlite" || -e "$storage/visitors" || -L "$storage/visitors" ]] || return 0
    backup=$(mktemp -d "$stage/progress.XXXXXXXX")
    if [[ -x /opt/cpanel/ea-php84/root/usr/bin/php ]]; then
        php_cli=/opt/cpanel/ea-php84/root/usr/bin/php
    fi
    (umask 077; "$php_cli" -- "$storage" "$backup" <<'PHP'
<?php
declare(strict_types=1);

[$script, $storage, $backup] = $argv;
$visitors = $storage . '/visitors';
if (is_link($visitors) || (file_exists($visitors) && (!is_dir($visitors) || !is_readable($visitors)))) {
    throw new RuntimeException('A böngészők haladásmappája nem olvasható.');
}
$files = glob($visitors . '/*.sqlite', GLOB_NOSORT);
if ($files === false) {
    throw new RuntimeException('A haladásadatbázisok nem listázhatók.');
}
$local = $storage . '/progress.sqlite';
if (file_exists($local) || is_link($local)) {
    $files[] = $local;
}
if ($files === []) {
    exit(0);
}
if (!extension_loaded('pdo_sqlite')) {
    throw new RuntimeException('A parancssori PHP-ból hiányzik a pdo_sqlite bővítmény.');
}
$nativeBackup = method_exists('SQLite3', 'backup');
if (!$nativeBackup) {
    $probe = new PDO('sqlite::memory:');
    $version = (string) $probe->query('SELECT sqlite_version()')->fetchColumn();
    if (version_compare($version, '3.27.0', '<')) {
        throw new RuntimeException('A haladásmentéshez a PHP sqlite3 bővítménye vagy SQLite 3.27.0 szükséges.');
    }
}
$options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::SQLITE_ATTR_OPEN_FLAGS => PDO::SQLITE_OPEN_READONLY];
foreach ($files as $file) {
    if (is_link($file) || !is_file($file) || !is_readable($file)) {
        throw new RuntimeException('Érvénytelen haladásadatbázis.');
    }
    $destination = $backup . substr($file, strlen($storage));
    $directory = dirname($destination);
    if (!is_dir($directory) && !mkdir($directory, 0700, true)) {
        throw new RuntimeException('A haladásmentés mappája nem hozható létre.');
    }
    if ($nativeBackup) {
        $source = new SQLite3($file, SQLITE3_OPEN_READONLY);
        $source->busyTimeout(5000);
        $snapshot = new SQLite3($destination, SQLITE3_OPEN_READWRITE | SQLITE3_OPEN_CREATE);
        if (!$source->backup($snapshot)) {
            throw new RuntimeException('Az SQLite online mentése sikertelen.');
        }
        $snapshot->close();
        $source->close();
    } else {
        $source = new PDO('sqlite:' . $file, options: $options);
        $source->exec('PRAGMA busy_timeout = 5000');
        $source->prepare('VACUUM INTO ?')->execute([$destination]);
    }
    $copy = new PDO('sqlite:' . $destination, options: $options);
    if ($copy->query('PRAGMA quick_check')->fetchColumn() !== 'ok') {
        throw new RuntimeException('A haladásmentés SQLite-ellenőrzése sikertelen.');
    }
}
PHP
    ) || fail 'A haladásmentés sikertelen. Az alkalmazás frissítése leállt.'
    [[ -n $(find "$backup" -type f -name '*.sqlite' -print -quit) ]] || return 0

    backup_root="$target.progress-backups"
    [[ ! -L "$backup_root" ]] || fail 'A haladásmentések mappája nem lehet szimbolikus link.'
    mkdir -p -m 0700 -- "$backup_root"
    chmod 0700 "$backup_root"
    snapshot="$backup_root/$(date -u +%Y%m%dT%H%M%SZ)-${backup##*.}"
    [[ ! -e "$snapshot" && ! -L "$snapshot" ]] || fail 'Már létezik haladásmentés ezen a néven.'
    mv -- "$backup" "$snapshot"
    printf 'Haladásmentés: %s\n' "$snapshot"
}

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
   && -d "$stage/next/storage" && ! -L "$stage/next/storage" ]] ||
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

if [[ -e "$target" ]]; then
    storage="$target/storage"
    if [[ -e "$storage" || -L "$storage" ]]; then
        [[ -d "$storage" && ! -L "$storage" ]] || fail 'Érvénytelen meglévő storage mappa.'
        chmod 0750 "$storage"
        [[ -w "$storage" ]] || fail 'A meglévő storage mappa nem írható a telepítőfióknak.'
        backup_progress "$storage"
    fi

    mkdir "$stage/previous" "$stage/installed"
    shopt -s dotglob nullglob
    stash_current public
    for entry in "$stage/next/"*; do
        name=${entry##*/}
        [[ $name != public ]] || continue
        [[ $name != storage || ! -d "$storage" ]] || continue
        install_entry "$entry"
    done
    install_entry "$stage/next/public"
else
    mv -- "$stage/next" "$target"
fi
activated=1
printf 'Telepítve. Dokumentumgyökér: %s/public\n' "$target"
REMOTE
)
quote() { local value=${1//\'/\'\\\'\'}; printf "'%s'" "$value"; }
ssh "${ssh_options[@]}" "$DEPLOY_USER@$DEPLOY_HOST" \
    "bash -c $(quote "$remote_script") -- $(quote "$DEPLOY_DIR")" < "$upload_dir/vadaszvizsga-elmelet-app-production.tar.gz"
