<?php

declare(strict_types=1);

const DEFAULT_TIMEZONE = 'Europe/Budapest';

function formatCount(int $count): string
{
    return number_format($count, 0, ',', "\u{00A0}");
}

function setting(string $name, string $default = ''): string
{
    /** @var array<string, mixed>|null $local */
    static $local = null;
    if ($local === null) {
        $root = dirname(__DIR__);
        $production = $root . '/.env.production';
        $path = is_file($root . '/.vadaszvizsga-release') && is_file($production) ? $production : $root . '/.env';
        $local = is_file($path) ? (@parse_ini_file($path, false, INI_SCANNER_RAW) ?: []) : [];
    }
    $value = getenv($name);
    $setting = $value === false ? ($local[$name] ?? $default) : $value;
    return is_string($setting) ? trim($setting) : $default;
}

function applicationUrl(): string
{
    $url = setting('APP_URL', 'http://127.0.0.1:8080');
    $parts = parse_url($url);
    if (!filter_var($url, FILTER_VALIDATE_URL) || !is_array($parts)
        || !in_array($parts['scheme'] ?? '', ['http', 'https'], true)
        || array_intersect_key($parts, array_flip(['user', 'pass', 'query', 'fragment']))) {
        return 'http://127.0.0.1:8080';
    }
    return rtrim($url, '/');
}

function applicationTimezone(): DateTimeZone
{
    /** @var DateTimeZone|null $timezone */
    static $timezone = null;
    if ($timezone === null) {
        $name = setting('APP_TIMEZONE', DEFAULT_TIMEZONE);
        $timezone = new DateTimeZone(in_array($name, DateTimeZone::listIdentifiers(), true) ? $name : DEFAULT_TIMEZONE);
    }
    return $timezone;
}

function examAt(): ?DateTimeImmutable
{
    $value = setting('EXAM_AT');
    $date = DateTimeImmutable::createFromFormat('!Y-m-d H:i', $value, applicationTimezone());
    return $date && $date->format('Y-m-d H:i') === $value ? $date : null;
}

function studyDayCount(): int
{
    $days = (int) setting('STUDY_DAYS', '17');
    return $days >= 1 && $days <= 365 ? $days : 17;
}

/**
 * @param list<StudyStage> $stages
 * @return StudySchedule
 */
function studySchedule(array $stages): array
{
    $exam = examAt();
    $today = new DateTimeImmutable('today', applicationTimezone());
    $days = studyDayCount();
    $end = $exam?->setTime(0, 0) ?? $today->modify("+$days days");
    $start = $end->modify("-$days days");
    $boundaries = [3, 8, 13, 17];
    $previous = 0;
    $milestones = [];
    foreach ($stages as $index => $stage) {
        $next = (int) ceil($days * $boundaries[$index] / 17);
        if ($next === $previous) {
            continue;
        }
        $first = $start->modify("+$previous days");
        $last = $start->modify('+' . ($next - 1) . ' days');
        $milestones[] = [
            ...$stage,
            'until' => $last->format('Y-m-d'),
            'dates' => $first == $last ? $first->format('m. d.') : $first->format('m. d.') . ' – ' . $last->format('m. d.'),
        ];
        $previous = $next;
    }
    return [
        'examAt' => $exam?->format(DATE_ATOM),
        'studyStartsOn' => $start->format('Y-m-d'),
        'studyEndOn' => $end->format('Y-m-d'),
        'milestones' => $milestones,
    ];
}
