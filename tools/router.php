<?php

declare(strict_types=1);

$public = realpath(__DIR__ . '/../public');
if ($public === false) {
    throw new RuntimeException('A public mappa hiányzik.');
}
$uri = $_SERVER['REQUEST_URI'] ?? '/';
$path = is_string($uri) ? parse_url($uri, PHP_URL_PATH) : null;
if ($path !== '/') {
    $decoded = is_string($path) ? rawurldecode($path) : '';
    $file = realpath($public . $decoded);
    if ($file !== false && str_starts_with($file, $public . '/') && is_file($file)
        && !preg_match('~(?:^|/)\.|/(?:php|user)\.ini$~i', $decoded)) {
        return false;
    }
    $_SERVER['REDIRECT_STATUS'] = '404';
}

require $public . '/index.php';
