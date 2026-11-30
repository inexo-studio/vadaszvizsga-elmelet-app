#!/usr/bin/env bash
set -euo pipefail
umask 022

cd -- "$(dirname -- "$0")/.."
bundle=vadaszvizsga-elmelet-app
with_local_materials=false
production=false
case ${1-} in
    --with-local-materials) bundle+=-local; with_local_materials=true; shift ;;
    --production) bundle+=-production; production=true; with_local_materials=true; shift ;;
esac
upload_dir=${1-}
if $production; then
    [[ -f .env.production ]] || {
        printf '%s\n' 'Az éles csomaghoz kell a .env.production.' >&2
        exit 1
    }
    production_url=$(sed -n 's/^APP_URL=//p' .env.production)
    if [[ ! $production_url =~ ^https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ || $production_url == https://www.* ]]; then
        printf '%s\n' 'Az éles APP_URL egy HTTPS-cím legyen www, útvonal és záró perjel nélkül.' >&2
        exit 1
    fi
fi
mkdir -p build
mkdir build/.release-lock || {
    printf '%s\n' 'Már folyamatban van egy helyi csomagolás.' >&2
    exit 1
}
stage=''
cleanup() {
    if [[ -n "$stage" ]]; then
        if [[ -d "$stage/previous" && ! -e "build/$bundle" ]]; then
            mv -- "$stage/previous" "build/$bundle" || return
        fi
        rm -rf -- "$stage"
    fi
    rmdir build/.release-lock
}
trap cleanup EXIT
stage=$(mktemp -d "$PWD/build/.release.XXXXXXXX")
release="$stage/$bundle"
mkdir -p "$release"/{public/assets,src,data,storage}

npm run deps:prepare
cp public/{index.php,api.php,photo.php,.htaccess,robots.txt,llms.txt} "$release/public/"
cp public/assets/{deer.svg,forest-hero.webp,forest-hero-960.webp,forest-hero-720.webp,og-share.jpg} "$release/public/assets/"
cp src/{app.php,config.php,photos.php} "$release/src/"
cp data/{catalog.sample.php,study.php,oral.php} "$release/data/"
cp .env.example LICENSE.md README.md "$release/"
if $production; then
    production_host=${production_url#https://}
    host_pattern=${production_host//./\\.}
    {
        printf '\nRewriteEngine On\n'
        printf 'RewriteCond %%{HTTPS} !=on [OR]\n'
        printf 'RewriteCond %%{HTTP_HOST} !^%s$ [NC]\n' "$host_pattern"
        printf 'RewriteRule ^ https://%s%%{REQUEST_URI} [R=308,L,NE]\n\n' "$production_host"
        if [[ -f .htaccess.production ]]; then
            cat .htaccess.production
        fi
    } >> "$release/public/.htaccess"
    printf 'APP_URL=%s\nAPP_DEBUG=0\nAPP_LOCAL_PROGRESS=0\n' "$production_url" > "$release/.env.production"
    sed -n '/^APP_TIMEZONE=/p; /^EXAM_AT=/p; /^EXAM_LOCATION=/p; /^STUDY_DAYS=/p' .env.production >> "$release/.env.production"
    chmod 600 "$release/.env.production"
fi
node_modules/.bin/tsc --outDir "$release/public/assets"
node tools/copy-calendar.mjs "$release/public/assets"

if $with_local_materials; then
    [[ -s data/catalog.json ]] || {
        printf '%s\n' 'A helyi katalógus hiányzik. Futtasd a README-ben leírt tananyagimportot.' >&2
        exit 1
    }
    cp data/catalog.json "$release/data/"
    mkdir -p "$release/research/downloads"
    php -d gd.jpeg_ignore_warning=0 -- "$release" <<'PHP'
<?php
declare(strict_types=1);

require 'src/photos.php';
require 'src/config.php';

$release = $argv[1];
$catalogue = json_decode(file_get_contents($release . '/data/catalog.json'), true, 512, JSON_THROW_ON_ERROR);
$photos = $catalogue['photos'];
$questionCount = count($catalogue['questions']);
$states = array_count_values($catalogue['audit']['questionStates']);
if ($questionCount === 0 || $questionCount !== ($states['practice'] ?? 0)) {
    throw new RuntimeException('A katalógus pontozható kérdéskészlete hiányos.');
}
$fingerprints = json_decode(file_get_contents('tools/photo-sha256.json'), true, 512, JSON_THROW_ON_ERROR);
$expectedIds = array_keys($fingerprints);
$actualIds = array_column($photos, 'id');
sort($expectedIds, SORT_NUMERIC);
sort($actualIds, SORT_NUMERIC);
if ($actualIds !== $expectedIds) {
    throw new RuntimeException('A katalógus fotósorszámai eltérnek az ellenőrzött forrásjegyzéktől.');
}
$photoRoot = realpath('research/downloads');
if ($photoRoot === false) {
    throw new RuntimeException('A forrásfotók mappája hiányzik.');
}
foreach ($photos as $photo) {
    $file = $photo['file'];
    $source = realpath($photoRoot . '/' . $file);
    if ($source === false || !str_starts_with($source, $photoRoot . '/') || !is_file($source) || !is_readable($source)
        || preg_match('~(?:^|/)\.{1,2}(?:/|$)|^/~', $file)) {
        throw new RuntimeException('Hiányzó vagy érvénytelen fotó: ' . $file);
    }
    $sourceBytes = filesize($source);
    $size = @getimagesize($source);
    if ($sourceBytes === false || $size === false || $size[2] !== IMAGETYPE_JPEG) {
        throw new RuntimeException('Érvénytelen JPEG-fotó: ' . $file);
    }
    $expectedDigest = $fingerprints[$photo['id']]['sha256'];
    if (!is_string($expectedDigest) || hash_file('sha256', $source) !== $expectedDigest) {
        throw new RuntimeException('A fotó eltér az ellenőrzött példánytól: ' . $file);
    }
    $decoded = null;
    if (function_exists('imagecreatefromjpeg')) {
        set_error_handler(static function () use ($file): never {
            throw new RuntimeException('Sérült JPEG-fotó: ' . $file);
        }, E_WARNING | E_NOTICE);
        try {
            $decoded = imagecreatefromjpeg($source);
        } finally {
            restore_error_handler();
        }
        if ($decoded === false) {
            throw new RuntimeException('Sérült JPEG-fotó: ' . $file);
        }
    }
    $destination = $release . '/research/downloads/' . $file;
    $directory = dirname($destination);
    if (!is_dir($directory) && !mkdir($directory, 0755, true)) {
        throw new RuntimeException('A fotómappa nem hozható létre: ' . $directory);
    }
    $optimized = encodeSmallerJpeg($source, $sourceBytes, $decoded);
    unset($decoded);
    if ($optimized === null ? !copy($source, $destination) : file_put_contents($destination, $optimized) !== strlen($optimized)) {
        throw new RuntimeException('Sikertelen fotómásolás: ' . $file);
    }
}
printf("Csomagolt tananyag: %s pontozható kamarai kérdés, %s egyéb tétel, %s fotó.\n",
    formatCount($questionCount), formatCount(count($catalogue['other'] ?? [])), formatCount(count($photos)));
PHP
fi

touch "$release/.vadaszvizsga-release"
LC_ALL=C COPYFILE_DISABLE=1 tar --numeric-owner -czf "$stage/$bundle.tar.gz" -C "$release" .
if [[ -n "$upload_dir" ]]; then
    ln -- "$stage/$bundle.tar.gz" "$upload_dir/$bundle.tar.gz"
fi
[[ ! -L "build/$bundle" && ! -L "build/$bundle.tar.gz" && ! -d "build/$bundle.tar.gz" ]] || {
    printf '%s\n' 'Érvénytelen build-kimeneti útvonal.' >&2
    exit 1
}
if [[ -e "build/$bundle" ]]; then
    [[ -f "build/$bundle/.vadaszvizsga-release" ]] || {
        printf 'A build/%s mappa egy másik csomaghoz tartozik.\n' "$bundle" >&2
        exit 1
    }
    mv "build/$bundle" "$stage/previous"
fi
mv "$release" "build/$bundle"
if ! mv -f "$stage/$bundle.tar.gz" "build/$bundle.tar.gz"; then
    mv "build/$bundle" "$stage/next"
    exit 1
fi
printf 'Elkészült: build/%s és build/%s.tar.gz\n' "$bundle" "$bundle"
