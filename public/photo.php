<?php

declare(strict_types=1);

require __DIR__ . '/../src/app.php';
require __DIR__ . '/../src/photos.php';

header('X-Robots-Tag: ' . ROBOTS_POLICY);

function optimizedJpeg(string $path, int $sourceBytes): ?string
{
    $modified = filemtime($path);
    if ($modified === false) {
        return encodeSmallerJpeg($path, $sourceBytes);
    }
    $directory = ROOT . '/storage/photo-cache';
    $key = hash('sha256', implode('|', [$path, $sourceBytes, $modified, PHOTO_LONG_EDGE, PHOTO_JPEG_QUALITY]));
    $cache = $directory . '/' . $key . '.jpg';
    $cached = is_file($cache) ? @file_get_contents($cache) : false;
    if ($cached !== false && str_starts_with($cached, "\xff\xd8") && str_ends_with($cached, "\xff\xd9")) {
        return $cached;
    }

    $contents = encodeSmallerJpeg($path, $sourceBytes);
    if ($contents === null || (!is_dir($directory) && !@mkdir($directory, 0750, true) && !is_dir($directory))) {
        return $contents;
    }
    $temporary = @tempnam($directory, 'photo-');
    if ($temporary !== false) {
        try {
            if (dirname($temporary) === realpath($directory) && @file_put_contents($temporary, $contents) === strlen($contents)) {
                @rename($temporary, $cache);
            }
        } finally {
            if (is_file($temporary)) {
                @unlink($temporary);
            }
        }
    }
    return $contents;
}

function photoMatchesCondition(string $etag, string $condition): bool
{
    $tags = array_map('trim', explode(',', $condition));
    return trim($condition) === '*' || in_array($etag, $tags, true) || in_array('W/' . $etag, $tags, true);
}

$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 200]]);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$directory = realpath(ROOT . '/research/downloads');
foreach (catalogue()['photos'] as $photo) {
    if ($photo['id'] !== $id || $directory === false) {
        continue;
    }
    $path = realpath($directory . '/' . $photo['file']);
    if ($path !== false && str_starts_with($path, $directory . '/') && is_file($path) && is_readable($path)) {
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, max-age=86400');
        $sourceBytes = filesize($path);
        $optimized = $sourceBytes === false ? null : optimizedJpeg($path, $sourceBytes);
        $digest = $optimized === null ? hash_file('sha256', $path) : hash('sha256', $optimized);
        if ($digest !== false) {
            $etag = '"' . $digest . '"';
            header('ETag: ' . $etag);
            $condition = $_SERVER['HTTP_IF_NONE_MATCH'] ?? '';
            if (is_string($condition) && photoMatchesCondition($etag, $condition)) {
                http_response_code($method === 'GET' || $method === 'HEAD' ? 304 : 412);
                exit;
            }
        }
        header('Content-Type: image/jpeg');
        if ($sourceBytes !== false) {
            header('Content-Length: ' . ($optimized !== null ? strlen($optimized) : $sourceBytes));
        }
        if ($method === 'HEAD') {
            exit;
        }
        if ($optimized !== null) {
            echo $optimized;
        } else {
            readfile($path);
        }
        exit;
    }
}
http_response_code(404);
