<?php

declare(strict_types=1);

require __DIR__ . '/../src/app.php';

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: ' . ROBOTS_POLICY);

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['study'] ?? null) === '1') {
        $study = study();
        unset($study['seasonRows'], $study['seasonNotes']);
        $catalogue = catalogue();
        echo json_encode([
            ...$study, 'cards' => array_values(cards()), 'modes' => modes(), 'progress' => progress(),
            'audit' => $catalogue['audit'], 'ungradedQuestions' => $catalogue['ungradedQuestions'],
            'sampleCatalogue' => $catalogue['sample'] ?? false,
            'timeZone' => applicationTimezone()->getName(),
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['attempt'])) {
        $id = $_GET['attempt'];
        if (!is_string($id) || !preg_match('/^[0-9a-f-]{36}$/D', $id)) {
            throw new InvalidArgumentException('Érvénytelen kör azonosító.');
        }
        $attempt = readAttempt($id);
        if ($attempt === null) {
            http_response_code(404);
        }
        echo json_encode($attempt, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['progress'] ?? null) === '1') {
        echo json_encode(progress(), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: GET, POST');
        http_response_code(405);
        echo '{"error":"POST szükséges."}';
        exit;
    }
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (!is_string($contentType) || strtolower(trim(explode(';', $contentType, 2)[0])) !== 'application/json') {
        throw new InvalidArgumentException('JSON szükséges.');
    }
    $input = file_get_contents('php://input', length: 65536);
    $body = $input !== false ? json_decode($input, true, 32, JSON_THROW_ON_ERROR) : null;
    if (!is_array($body)) {
        throw new InvalidArgumentException('Érvénytelen adat.');
    }
    $result = match ($body['action'] ?? '') {
        'attempt' => saveAttempt($body),
        'oral' => saveOral($body),
        'oralCheck' => saveOralCheck($body),
        'seasonRuleCheck' => saveSeasonRuleCheck($body),
        default => throw new InvalidArgumentException('Ismeretlen művelet.'),
    };
    echo json_encode(['result' => $result, 'progress' => progress()], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (InvalidArgumentException | JsonException $error) {
    http_response_code(422);
    echo json_encode(['error' => $error instanceof JsonException ? 'Érvénytelen adat.' : $error->getMessage()]);
} catch (Throwable $error) {
    error_log(setting('APP_DEBUG') === '1' ? (string) $error : $error::class);
    http_response_code(500);
    echo '{"error":"A mentés most nem sikerült."}';
}
