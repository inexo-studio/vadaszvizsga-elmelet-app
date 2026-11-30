<?php

declare(strict_types=1);

require __DIR__ . '/../src/config.php';

$url = applicationUrl();
$port = parse_url($url, PHP_URL_PORT) ?? 8080;
$interface = ($argv[1] ?? '') === '--lan' ? '0.0.0.0' : '127.0.0.1';
$public = dirname(__DIR__) . '/public';
$command = escapeshellarg(PHP_BINARY) . ' -S ' . escapeshellarg("$interface:$port") . ' -t ' . escapeshellarg($public)
    . ' ' . escapeshellarg(__DIR__ . '/router.php');
passthru($command, $status);
exit($status);
