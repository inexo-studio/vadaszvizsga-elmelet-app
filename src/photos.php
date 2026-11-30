<?php

declare(strict_types=1);

const PHOTO_LONG_EDGE = 1100;
const PHOTO_JPEG_QUALITY = 84;
const PHOTO_REENCODE_BYTES = 300 * 1024;

function encodeSmallerJpeg(string $path, int $sourceBytes, ?GdImage $decoded = null): ?string
{
    if (!function_exists('imagecreatefromjpeg')) {
        return null;
    }

    $size = $decoded === null ? getimagesize($path) : [imagesx($decoded), imagesy($decoded)];
    if ($size === false) {
        return null;
    }
    $longEdge = max($size[0], $size[1]);
    if ($longEdge <= PHOTO_LONG_EDGE && $sourceBytes <= PHOTO_REENCODE_BYTES) {
        return null;
    }
    $image = $decoded ?? @imagecreatefromjpeg($path);
    if ($image === false) {
        return null;
    }
    if ($longEdge > PHOTO_LONG_EDGE) {
        $width = max(1, (int) round(PHOTO_LONG_EDGE * $size[0] / $longEdge));
        $height = max(1, (int) round(PHOTO_LONG_EDGE * $size[1] / $longEdge));
        $image = imagescale($image, $width, $height);
        if ($image === false) {
            return null;
        }
    }

    ob_start();
    $encoded = imagejpeg($image, null, PHOTO_JPEG_QUALITY);
    $contents = ob_get_clean();
    return $encoded && is_string($contents) && $contents !== '' && strlen($contents) < $sourceBytes ? $contents : null;
}
