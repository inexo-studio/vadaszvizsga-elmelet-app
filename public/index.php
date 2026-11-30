<?php

declare(strict_types=1);

require __DIR__ . '/../src/app.php';

function versionedAssetUrl(string $asset, string $prefix = ''): string
{
    $path = __DIR__ . '/' . $asset;
    $digest = is_file($path) && is_readable($path) ? hash_file('sha256', $path) : false;
    $url = $digest === false ? $asset : $asset . '?v=' . substr($digest, 0, 16);
    return $prefix . $url;
}

$notFound = ($_SERVER['REDIRECT_STATUS'] ?? '') === '404';
if ($notFound) {
    http_response_code(404);
}
$canonical = applicationUrl();
$canonicalHref = htmlspecialchars($canonical, ENT_QUOTES, 'UTF-8');
$title = 'Vadászvizsga – elmélet';
$description = 'Magyar nyelvű tanulóalkalmazás az elméleti vadászvizsgához.';
$prefix = $notFound ? rtrim(parse_url($canonical, PHP_URL_PATH) ?: '', '/') . '/' : '';
$menuPrefix = htmlspecialchars($prefix, ENT_QUOTES, 'UTF-8');
$notFoundPanel = <<<HTML
    <section class="panel not-found" aria-labelledby="not-found-title">
        <h1 id="not-found-title"><span class="not-found-code">404</span> Az oldal nem található</h1>
        <p>Ennek a nyomnak itt vége. Folytasd a keresést a kezdőlapról.</p>
        <a class="button" href="{$menuPrefix}#kezdolap">Vissza a kezdőlapra</a>
    </section>
    HTML;

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: ' . ROBOTS_POLICY);
header('Referrer-Policy: no-referrer');
header('Permissions-Policy: microphone=(self), camera=(), geolocation=()');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
$now = localNow();
$exam = examAt();
$venue = setting('EXAM_LOCATION');
$months = [1 => 'jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
$examLabel = $exam ? $months[(int) $exam->format('n')] . $exam->format(' j. H:i') : '';
$remaining = $exam ? max(0, $exam->getTimestamp() - $now->getTimestamp()) : 0;
$remainingDays = intdiv($remaining, 86400);
$formatNumber = static fn (int $count): string => number_format($count, 0, ',', "\u{00A0}");
$countdown = $remaining === 0 ? 'Eljött a vizsganap' : sprintf(
    '%s nap %02d:%02d:%02d',
    $formatNumber($remainingDays),
    intdiv($remaining, 3600) % 24,
    intdiv($remaining, 60) % 60,
    $remaining % 60,
);
$asset = static fn (string $path): string => htmlspecialchars(versionedAssetUrl($path, $prefix), ENT_QUOTES, 'UTF-8');
$logo = $asset('assets/deer.svg');
$shell = [
    'examAt' => $exam?->format(DATE_ATOM),
    'appUrl' => $notFound ? null : versionedAssetUrl('assets/app.js'),
    'calendar' => [
        'style' => versionedAssetUrl('assets/calendar/dark.css'),
        'script' => versionedAssetUrl('assets/calendar/flatpickr.min.js'),
        'locale' => versionedAssetUrl('assets/calendar/hu.js'),
    ],
];
?>
<!doctype html>
<html lang="hu">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="<?= ROBOTS_POLICY ?>">
    <meta name="theme-color" content="#14241c">
    <meta name="description" content="<?= $description ?>">
    <?php if (!$notFound): ?>
        <link rel="canonical" href="<?= $canonicalHref ?>">
        <meta property="og:type" content="website">
        <meta property="og:locale" content="hu_HU">
        <meta property="og:title" content="<?= $title ?>">
        <meta property="og:description" content="<?= $description ?>">
        <meta property="og:url" content="<?= $canonicalHref ?>">
        <meta property="og:image" content="<?= htmlspecialchars(versionedAssetUrl('assets/og-share.jpg', $canonical . '/'), ENT_QUOTES, 'UTF-8') ?>">
        <meta property="og:image:type" content="image/jpeg">
        <meta property="og:image:width" content="1200">
        <meta property="og:image:height" content="630">
        <meta property="og:image:alt" content="Szarvas a ködös erdőben a Vadászvizsga – elmélet címmel.">
        <meta name="twitter:card" content="summary_large_image">
    <?php endif; ?>
    <title><?= $notFound ? '404 · ' : '' ?><?= $title ?></title>
    <link rel="icon" href="<?= $logo ?>" type="image/svg+xml">
    <link rel="stylesheet" href="<?= $asset('assets/style.css') ?>">
    <script type="module" src="<?= $menuPrefix ?>assets/shell.js"></script>
</head>
<body>
    <a class="skip" href="#main">Ugrás a tartalomra</a>
    <header class="topbar">
        <button type="button" class="menu-toggle" id="menu-toggle" aria-controls="site-menu" aria-expanded="false">Menü</button>
        <a class="brand" href="<?= $menuPrefix ?>#kezdolap">
            <img class="mark" src="<?= $logo ?>" alt="" width="48" height="48">
            <span>Vadászvizsga<small>Elmélet</small></span>
        </a>
        <div class="topbar-exam"<?= $exam ? '' : ' hidden' ?>>
            <span class="exam-label">Elméleti vizsga <span>·
                <time<?= $exam === null ? '' : ' datetime="' . $exam->format(DATE_ATOM) . '"' ?>><?= htmlspecialchars($examLabel, ENT_QUOTES, 'UTF-8') ?></time>
            </span></span>
            <span class="countdown" id="countdown" role="timer" aria-live="off" aria-label="A vizsgáig hátralévő idő"><?= $countdown ?></span>
        </div>
    </header>
    <div class="app-layout">
        <aside class="sidebar" id="site-menu">
            <nav class="navigation" aria-label="Főmenü">
                <a href="<?= $menuPrefix ?>#kezdolap" data-route="kezdolap"<?= $notFound ? '' : ' aria-current="page"' ?>><span aria-hidden="true">⌂</span>Kezdőlap</a>
                <a href="<?= $menuPrefix ?>#utiterve" data-route="utiterve"><span aria-hidden="true">◇</span>Útiterv</a>
                <a href="<?= $menuPrefix ?>#gyakorlas" data-route="gyakorlas"><span aria-hidden="true">◫</span>Gyakorlás</a>
                <a href="<?= $menuPrefix ?>#anyagok" data-route="anyagok"><span aria-hidden="true">▤</span>Anyaglista</a>
                <a href="<?= $menuPrefix ?>#szobeli" data-route="szobeli"><span aria-hidden="true">≡</span>Szóbeli tételek</a>
                <a href="<?= $menuPrefix ?>#haladas" data-route="haladas"><span aria-hidden="true">◴</span>Haladás</a>
                <a href="<?= $menuPrefix ?>#forrasok" data-route="forrasok"><span aria-hidden="true">↗</span>Linkgyűjtemény</a>
            </nav>
            <?php if ($venue !== ''): ?>
                <div class="sidebar-note">Vizsgahelyszín<span><?= htmlspecialchars($venue, ENT_QUOTES, 'UTF-8') ?></span></div>
            <?php endif; ?>
        </aside>
        <main id="main" class="main" tabindex="-1">
            <?php if ($notFound): ?>
                <?= $notFoundPanel ?>
            <?php else: ?>
                <section class="hero" id="home-hero">
                    <img class="hero-image" src="<?= $asset('assets/forest-hero.webp') ?>"
                        srcset="<?= $asset('assets/forest-hero-720.webp') ?> 720w,
                            <?= $asset('assets/forest-hero-960.webp') ?> 960w, <?= $asset('assets/forest-hero.webp') ?> 1440w"
                        sizes="(max-width: 760px) calc(100vw - 2rem), (max-width: 1050px) calc(68vw - 160px), (max-width: 1582px) calc(68vw - 216px), 860px"
                        alt="" fetchpriority="high" width="1440" height="960">
                    <div class="hero-copy">
                        <p class="eyebrow">Felkészülés · <span id="home-study-days"><?= $formatNumber($exam === null ? studyDayCount() : $remainingDays) ?></span> nap</p>
                        <h1>Készülj fel a vadászvizsgára!</h1>
                        <p>Gyakorolj rövid körökben és kövesd a haladásodat a vizsgáig.</p>
                        <div class="actions">
                            <a class="button" id="home-primary" href="#gyakorlas">Napi gyakorlás</a>
                            <a class="button secondary" href="#utiterve">Útiterv</a>
                        </div>
                    </div>
                </section>
                <p id="study-loading" class="note" role="status" hidden>A tananyag betöltése…</p>
                <p id="study-load-error" class="error" role="status" hidden>A tananyag most nem tölthető be. <a href="">Próbáld újra</a>.</p>
                <noscript>A gyakorláshoz engedélyezd a JavaScriptet.</noscript>
            <?php endif; ?>
        </main>
    </div>
    <?php if (!$notFound): ?>
        <template id="not-found-panel"><?= $notFoundPanel ?></template>
    <?php endif; ?>
    <script type="application/json" id="app-shell"><?= json_encode($shell, JSON_THROW_ON_ERROR | JSON_HEX_TAG) ?></script>
</body>
</html>
