<?php

declare(strict_types=1);

require __DIR__ . '/../src/app.php';

putenv('HUNTING_EXAM_DB=:memory:');

/** @phpstan-assert true $condition */
function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

/** @param OralStudy $oralStudy */
function checkStudyNote(array $oralStudy, string $key, string $context): void
{
    $note = $oralStudy['answers'][$key] ?? null;
    check($note !== null && trim($note[0]) !== '' && trim($note[1]) !== '' && $note[2] !== [],
        "Hiányzó magyarázat vagy forrásjegyzék: $context / $key");
    foreach ($note[2] as $source) {
        $citation = $oralStudy['sources'][$source] ?? null;
        check($citation !== null && trim($citation['label']) !== '' && trim($citation['url']) !== '',
            "Hiányzó forráshivatkozás: $context / $key / $source");
    }
}

$study = study();
$notes = $study['writtenNotes'];
$oralStudy = $study['oralStudy'];
check(array_keys($oralStudy['titles']) === range(1, 50), 'Hibás szóbeli témacímlista.');
check(array_keys($oralStudy['tickets']) === range(1, 50), 'Hibás szóbeli tétellista.');
foreach ($oralStudy['titles'] as $number => $titles) {
    check(count($titles) === 5, "Hiányzó vagy többlet témacím: $number. tétel.");
    foreach ($titles as $title) {
        check(trim($title) !== '', "Üres szóbeli témacím: $number. tétel.");
    }
}
foreach ($oralStudy['tickets'] as $number => $parts) {
    foreach ($parts as $part => $keys) {
        $context = "$number/$part. szóbeli alkérdés";
        check($part >= 1 && $part <= 5, "Érvénytelen alkérdés: $context");
        check($keys !== [], "Hiányzó jegyzetlista: $context");
        foreach ($keys as $key) {
            check($key !== '', "Hibás jegyzetazonosító: $context");
            checkStudyNote($oralStudy, $key, $context);
        }
    }
}
foreach ($oralStudy['partial'] as $number => $parts) {
    foreach ($parts as $part => $reason) {
        check(!empty($oralStudy['tickets'][$number][$part]) && trim($reason) !== '',
            "Hibás szóbeli hiányjelzés: $number/$part. alkérdés");
    }
}
$written = array_filter(cards(), fn(array $card) => $card['kind'] === 'test');
$ungradedNotes = $study['ungradedNotes'];
$writtenWithGeneralLesson = 0;
foreach ($written as $id => $card) {
    $key = $notes[$id] ?? $ungradedNotes[$id] ?? null;
    if ($key !== null) {
        checkStudyNote($oralStudy, $key, $id);
        continue;
    }
    $lesson = $study['lessons'][$card['lesson']] ?? null;
    check($lesson !== null && trim($lesson['title']) !== '' && $lesson['points'] !== [] && $lesson['links'] !== [],
        "Hiányzó általános lecke: $id");
    $writtenWithGeneralLesson++;
}
check(array_diff_key($notes, $written) === [], 'Ismeretlen kérdésre mutató írásbeli magyarázat.');
$ungradedIds = array_column(catalogue()['ungradedQuestions'], 'id');
foreach ($ungradedIds as $id) {
    checkStudyNote($oralStudy, $ungradedNotes[$id] ?? '', "Pontozatlan kérdés: $id");
}
check(array_diff(array_keys($ungradedNotes), $ungradedIds, array_keys($written)) === [],
    'Ismeretlen írásbeli kérdésre mutató forrásjegyzet.');

$photoSpecies = array_fill_keys(array_column(catalogue()['photos'], 'species'), true);
$missingPhotoNotes = array_diff_key($photoSpecies, $study['photoNotes']);
check($missingPhotoNotes === [], 'Hiányzó képes tananyag: ' . implode(', ', array_keys($missingPhotoNotes)));
foreach ($study['photoNotes'] as $species => $key) {
    check(isset($photoSpecies[$species]), "Ismeretlen faj a képes tananyagban: $species");
    checkStudyNote($oralStudy, $key, "Képes tananyag: $species");
}

$photos = array_slice(array_filter(cards(), fn(array $card) => $card['kind'] === 'photo'), 0, 8);
$items = [];
foreach ($photos as $card) {
    $items[] = ['id' => $card['id'], 'answer' => $card['answer']];
}
check(isset($items[0]), 'A képes próba első feladata hiányzik.');
$items[0]['answer'] = '';
$body = ['id' => '00000000-0000-4000-8000-000000000001', 'mode' => 'photo', 'items' => $items];

$first = saveAttempt($body);
check($first['correct'] === 7 && $first['total'] === 8, 'Hibás fotópontszám.');
$mallard = cards()['p-14'];
check(isCorrectAnswer($mallard, 'TOKESRECE') && isCorrectAnswer($mallard, "TO\u{030B}KE\u{0301}S\u{00A0}‑\u{202F}RECE"),
    'Az ékezet, a szóköz vagy a kötőjel befolyásolja a fajpontot.');
check(isCorrectAnswer($mallard, 'TÕKÈS RÉCE') && isCorrectAnswer($mallard, "TO\u{0303}KE\u{0300}S RE\u{0301}CE"),
    'Az egybeírt vagy különálló latin ékezetek eltérő fajpontot adnak.');
check(!isCorrectAnswer($mallard, 'Kendermagos réce') && !isCorrectAnswer($mallard, ''),
    'Másik faj vagy üres válasz elfogadva.');
check(!isCorrectAnswer($mallard, 'Τőkés réce'), 'A görög tau betű latin T-ként lett elfogadva.');
$photoNames = [];
foreach (cards() as $card) {
    if ($card['kind'] !== 'photo') {
        continue;
    }
    $species = $card['answer'];
    foreach ([$species, ...(study()['photoAliases'][$species] ?? [])] as $accepted) {
        $key = normalizedSpecies($accepted);
        check(($photoNames[$key] ?? $species) === $species, 'Fajnév vagy névváltozat ütközik.');
        check(isCorrectAnswer($card, $accepted), 'Helyes fajnévváltozat elutasítva.');
        $photoNames[$key] = $species;
    }
}
check(!isCorrectAnswer(cards()['p-18'], 'Vörös fogoly'), 'A fogoly és a vörös fogoly összekeverve.');
check(saveAttempt($body) === $first, 'Eltér az újraküldött eredmény.');
$progress = progress();
check($progress['total'] === 1 && $progress['xp'] === $first['xp'], 'Megkettőződött a mentés.');
check($progress['review'] === [$items[0]['id']] && count($progress['seen']) === 7, 'Hibás ismétlőlista.');

$review = ['id' => '00000000-0000-4000-8000-000000000002', 'mode' => 'review',
    'items' => [['id' => $items[0]['id'], 'answer' => cards()[$items[0]['id']]['answer']]]];
saveAttempt($review);
$progress = progress();
check($progress['review'] === [] && count($progress['seen']) === 8, 'A sikeres ismétlés elveszett.');
check($progress['history'][0]['id'] === $review['id'], 'Hibás az előzmények sorrendje.');
// Az őszi óraátállításnál a második 02:05 későbbi az első 02:55-nél.
$stamp = database()->prepare('UPDATE attempts SET completed_at = ? WHERE id = ?');
$stamp->execute(['2026-10-25T02:55:00+02:00', $body['id']]);
$stamp->execute(['2026-10-25T02:05:00+01:00', $review['id']]);
$progress = progress();
check($progress['history'][0]['id'] === $review['id'] && $progress['review'] === [],
    'Óraátállításkor felcserélődött a két válasz.');

$before = progress();
check(readAttempt($body['id']) === $first, 'A visszaolvasott válaszok eltérnek.');
check(readAttempt('00000000-0000-4000-8000-000000000099') === null, 'A hiányzó körnek van eredménye.');
check(progress() === $before, 'A visszanézés megváltoztatta a haladást.');
$question = cards()['q-1101'];
$legacyAnswer = str_replace("\n", '', $question['answer']);
check($legacyAnswer !== $question['answer'] && isCorrectAnswer($question, $legacyAnswer),
    'A régi katalógusból mentett helyes válasz nem kapott pontot.');
// A fajválasz és a korcsoport egymástól független eredmény.
$agePhotos = array_values(array_filter(cards(), fn(array $card) => !empty($card['ageGroup'])));
$otherPhotos = array_values(array_filter(cards(), fn(array $card) => $card['kind'] === 'photo' && empty($card['ageGroup'])));
$timedItems = [];
foreach (array_merge(array_slice($agePhotos, 0, 5), array_slice($otherPhotos, 0, 10)) as $index => $card) {
    $entry = ['id' => $card['id'], 'answer' => $index === 2 ? '' : $card['answer']];
    if ($index < 5) {
        $ageGroup = $card['ageGroup'] ?? throw new RuntimeException('A trófeás próba korcsoportja hiányzik.');
        $entry['ageAnswer'] = match ($index) {
            0 => '',
            1 => $ageGroup === 'Öreg' ? 'Fiatal' : 'Öreg',
            default => $ageGroup,
        };
    }
    $timedItems[] = $entry;
}
$timed = ['id' => '00000000-0000-4000-8000-000000000003', 'mode' => 'photoTimed', 'items' => $timedItems];
$result = saveAttempt($timed);
check($result['correct'] === 14 && array_column($result['items'], 'ageOk') === [false, false, true, true, true],
    'A faj- és korcsoportpontozás eltér a válaszoktól.');
check(readAttempt($timed['id']) === $result && saveAttempt($timed) === $result, 'A korcsoporteredmény eltér újranyitás után.');
check(progress()['latestPhotoTimed'] === [
    'id' => $timed['id'], 'correct' => 14, 'total' => 15, 'items' => $result['items'],
], 'Az utolsó időzített képes próba adatai eltérnek a mentéstől.');
$ageMistakes = array_column(array_slice($timedItems, 0, 2), 'id');
check(progress()['reviewAge'] === $ageMistakes && in_array($timedItems[2]['id'], progress()['review'], true),
    'Kimaradt egy önálló faj- vagy korcsoporthiba az ismétlésből.');
$answeredAges = array_column(array_slice($timedItems, 1, 4), 'id');
check(progress()['seenAge'] === $answeredAges && !in_array($timedItems[2]['id'], progress()['seen'], true),
    'A kihagyott korcsoport vagy fajnév megválaszoltnak számított.');
foreach ($timed['items'] as $index => $entry) {
    unset($timed['items'][$index]['ageAnswer']);
}
$timed['id'] = '00000000-0000-4000-8000-000000000004';
check(array_column(saveAttempt($timed)['items'], 'ageOk') === [], 'A régi fajfelismerési kör korpontot kapott.');
$speciesOnly = ['id' => '00000000-0000-4000-8000-000000000009', 'mode' => 'photo',
    'items' => array_slice($timed['items'], 0, 8)];
saveAttempt($speciesOnly);
check((progress()['latestPhotoTimed']['id'] ?? null) === $timed['id'], 'A rövid képes kör felülírta az utolsó időzített próbát.');
check(progress()['reviewAge'] === $ageMistakes && array_diff($ageMistakes, progress()['review']) === []
    && progress()['seenAge'] === $answeredAges,
    'A fajnév ismétlése törölte a korcsoporthibát.');
$ageReview = ['id' => '00000000-0000-4000-8000-000000000010', 'mode' => 'review', 'items' => array_map(
    fn (string $id): array => ['id' => $id, 'answer' => cards()[$id]['answer'], 'ageAnswer' => cards()[$id]['ageGroup'] ?? ''],
    $ageMistakes
)];
$ageReview['items'][0]['answer'] = '';
check(array_column(saveAttempt($ageReview)['items'], 'ageOk') === [true, true], 'Az ismételt korcsoportok nem kaptak pontot.');
check(progress()['reviewAge'] === [] && !in_array($ageMistakes[1], progress()['review'], true)
    && in_array($ageMistakes[0], progress()['review'], true), 'Az ismétlőlista összemosta a faj- és korcsoporthibát.');
check(count(progress()['seenAge']) === 5 && in_array($ageMistakes[0], progress()['seenAge'], true),
    'A korcsoportismétlés nem számított bele a lefedettségbe.');

$seasonItems = [];
foreach (array_slice(array_filter(cards(), fn(array $card) => $card['kind'] === 'season'), 0, 10) as $card) {
    $seasonItems[] = ['id' => $card['id'], 'answer' => $card['answer']];
}
$rule = "Saját jogi válasz.\nMásodik sor.";
check(isset($seasonItems[0], $seasonItems[9]), 'Hiányos a tízfajos idénypróba.');
$seasonItems[0]['seasonRuleAnswer'] = $rule;
$season = ['id' => '00000000-0000-4000-8000-000000000005', 'mode' => 'season', 'items' => $seasonItems];
$seasonResult = saveAttempt($season);
check($seasonResult['correct'] === 10 && ($seasonResult['items'][0]['seasonRuleAnswer'] ?? null) === $rule,
    'Az írásos jogi válasz elveszett vagy módosította az alapidény pontját.');
check(readAttempt($season['id']) === $seasonResult && !isset($seasonResult['items'][1]['seasonRuleAnswer']),
    'Eltért a jogi válasz vagy a kihagyott válasz visszaolvasása.');

$checked = $season;
$checked['id'] = '00000000-0000-4000-8000-000000000008';
foreach (range(0, 8) as $index) {
    $checked['items'][$index]['seasonRuleAnswer'] = $rule;
}
$checked['items'][9]['answer'] = '';
$checked['items'][9]['seasonRuleAnswer'] = $rule;
saveAttempt($checked);
$uncheckedProgress = progress();
check($uncheckedProgress['bestSeasonChecked'] === null && $uncheckedProgress['confirmedSeasonRules'] === [],
    'Az átnézetlen dátumpont teljes válasznak számított.');
foreach (range(0, 8) as $index) {
    saveSeasonRuleCheck(['id' => $checked['id'], 'itemId' => $checked['items'][$index]['id'], 'correct' => true]);
}
$checkedResult = readAttempt($checked['id']);
check($checkedResult !== null, 'A javított idénypróba hiányzik.');
$checkedProgress = progress();
check($checkedProgress['bestSeasonChecked'] === 9 && $checkedProgress['bestSeason'] === 10 && $checkedResult['correct'] === 9
    && count($checkedProgress['confirmedSeasonRules']) === 9,
    'Eltér a teljes válasz és az alapidény pontozása.');
check(saveAttempt($checked) === $checkedResult && array_column($checkedResult['items'], 'seasonRuleOk') === array_fill(0, 9, true),
    'Az ismételt mentés módosította az önellenőrzést.');
$firstCheck = ['id' => $checked['id'], 'itemId' => $checked['items'][0]['id']];
saveSeasonRuleCheck($firstCheck + ['correct' => false]);
check(progress()['bestSeasonChecked'] === 8 && (readAttempt($checked['id'])['items'][0]['seasonRuleOk'] ?? null) === false,
    'Az önellenőrzés módosítása nem jelent meg.');
saveSeasonRuleCheck($firstCheck + ['correct' => null]);
check(!isset(readAttempt($checked['id'])['items'][0]['seasonRuleOk']), 'Az önellenőrzés törlése nem maradt meg.');
$allSeasonItems = [];
foreach (array_filter(cards(), fn (array $card) => $card['kind'] === 'season') as $card) {
    $allSeasonItems[] = ['id' => $card['id'], 'answer' => $card['answer'], 'seasonRuleAnswer' => $rule];
}
$allSeasons = ['id' => '00000000-0000-4000-8000-000000000011', 'mode' => 'seasonAll', 'items' => $allSeasonItems];
saveAttempt($allSeasons);
foreach ($allSeasonItems as $entry) {
    saveSeasonRuleCheck(['id' => $allSeasons['id'], 'itemId' => $entry['id'], 'correct' => true]);
}
$allSeasonResult = readAttempt($allSeasons['id']);
check($allSeasonResult !== null, 'Az összes idény eredménye hiányzik.');
check($allSeasonResult['correct'] === 44 && array_column($allSeasonResult['items'], 'seasonRuleOk') === array_fill(0, 44, true),
    'Az összes idény önellenőrzése hiányosan került vissza a mentett körbe.');
$allSeasonProgress = progress();
check(saveAttempt($allSeasons) === $allSeasonResult && $allSeasonProgress['bestSeasonChecked'] === 8
    && count($allSeasonProgress['confirmedSeasonRules']) === 44,
    'A 44-es kör felülírta a tízfajos eredményt vagy a mentett jogi jelöléseket.');
$legalReviewItem = $allSeasonItems[0];
$legalReviewId = $legalReviewItem['id'];
$allSeasonCheck = ['id' => $allSeasons['id'], 'itemId' => $legalReviewId];
saveSeasonRuleCheck($allSeasonCheck + ['correct' => false]);
$wrongSeasonProgress = progress();
check(in_array($legalReviewId, $wrongSeasonProgress['review'], true)
    && !in_array($legalReviewId, $wrongSeasonProgress['confirmedSeasonRules'], true),
    'A helyes dátum elfedte a hibás jogi választ.');
$dateOnlyReview = [
    'id' => '00000000-0000-4000-8000-000000000012',
    'mode' => 'review',
    'items' => [['id' => $legalReviewId, 'answer' => $legalReviewItem['answer']]],
];
saveAttempt($dateOnlyReview);
$dateOnlyProgress = progress();
check(in_array($legalReviewId, $dateOnlyProgress['review'], true), 'Az átnézetlen jogi válasz megszüntette az ismétlést.');
$legalReview = ['id' => '00000000-0000-4000-8000-000000000013', 'mode' => 'review', 'items' => [$legalReviewItem]];
saveAttempt($legalReview);
$legalReviewCheck = ['id' => $legalReview['id'], 'itemId' => $legalReviewId];
saveSeasonRuleCheck($legalReviewCheck + ['correct' => true]);
check((readAttempt($legalReview['id'])['items'][0]['seasonRuleOk'] ?? null) === true,
    'A vegyes ismétlőkör jogi jelölése nem olvasható vissza.');
saveSeasonRuleCheck($allSeasonCheck + ['correct' => false]);
$repairedSeasonProgress = progress();
check(!in_array($legalReviewId, $repairedSeasonProgress['review'], true) && $repairedSeasonProgress['bestSeasonChecked'] === 8
    && in_array($legalReviewId, $repairedSeasonProgress['confirmedSeasonRules'], true),
    'A korábbi kör jelölése elfedte a javítást vagy megváltozott a tízfajos eredmény.');
saveSeasonRuleCheck($legalReviewCheck + ['correct' => null]);
$revertedReviewProgress = progress();
check(in_array($legalReviewId, $revertedReviewProgress['review'], true), 'A visszavont javítás után elmaradt az ismétlés.');
$blankId = $allSeasonItems[1]['id'];
$blank = ['id' => '00000000-0000-4000-8000-000000000014', 'mode' => 'review',
    'items' => [array_replace($allSeasonItems[1], ['seasonRuleAnswer' => ''])]];
check(!in_array($blankId, progress()['review'], true), 'A korábbi helyes jogi válasz ismétlésre került.');
$blankResult = saveAttempt($blank);
$blankSeasonProgress = progress();
check($blankResult['correct'] === 1 && ($blankResult['items'][0]['seasonRuleAnswer'] ?? null) === ''
    && in_array($blankId, $blankSeasonProgress['review'], true)
    && !in_array($blankId, $blankSeasonProgress['confirmedSeasonRules'], true),
    'A kihagyott jogi válasz eltűnt, vagy nem került az ismétlőlistára.');
$filled = ['id' => '00000000-0000-4000-8000-000000000015', 'mode' => 'review', 'items' => [$allSeasonItems[1]]];
saveAttempt($filled);
$filledProgress = progress();
check(in_array($blankId, $filledProgress['review'], true), 'Az átnézetlen javítás törölte a kihagyást.');
$filledCheck = ['id' => $filled['id'], 'itemId' => $blankId];
saveSeasonRuleCheck($filledCheck + ['correct' => true]);
check(!in_array($blankId, progress()['review'], true), 'A helyes javítás után megmaradt a kihagyás.');
saveSeasonRuleCheck($filledCheck + ['correct' => null]);
$revertedBlankProgress = progress();
check(in_array($blankId, $revertedBlankProgress['review'], true), 'A helyes jelölés visszavonása után elmaradt az ismétlés.');
foreach ([[$checked['id'], $checked['items'][9]['id']], [$season['id'], $season['items'][1]['id']], [$body['id'], $items[0]['id']]] as [$attemptId, $itemId]) {
    try {
        saveSeasonRuleCheck(['id' => $attemptId, 'itemId' => $itemId, 'correct' => true]);
        throw new RuntimeException('Értékelhetővé vált egy alkalmatlan válasz.');
    } catch (InvalidArgumentException $error) {
        check($error->getMessage() === 'Az önellenőrzéshez helyes alapidény és írásos jogi válasz kell.',
            'Eltérő hiba az önellenőrzésnél.');
    }
}

$review['items'][0]['seasonRuleAnswer'] = $rule;
try {
    saveAttempt($review);
    throw new RuntimeException('Fajfotóhoz is menthető jogi válasz.');
} catch (InvalidArgumentException $error) {
    check($error->getMessage() === 'Érvénytelen jogi válasz.', 'Eltérő hiba a nem idényhez küldött jogi válasznál.');
}
$season['items'][0]['seasonRuleAnswer'] = str_repeat('📖', 201);
try {
    saveAttempt($season);
    throw new RuntimeException('A jogi válasz túllépheti az űrlap mezőhosszát.');
} catch (InvalidArgumentException $error) {
    check($error->getMessage() === 'Érvénytelen jogi válasz.', 'Eltérő hiba a túl hosszú jogi válasznál.');
}

$writtenItems = [];
foreach (array_slice(array_filter(cards(), fn(array $card) => $card['kind'] === 'test'), 0, 10) as $card) {
    $writtenItems[] = ['id' => $card['id'], 'answer' => $card['answer']];
}
$written = ['id' => '00000000-0000-4000-8000-000000000006', 'mode' => 'test', 'items' => $writtenItems];
$pool = ['size' => 869, 'matchedKeys' => 1099];
$written['writtenPool'] = $pool;
$writtenResult = saveAttempt($written);
check($writtenResult['correct'] === 10 && ($writtenResult['writtenPool'] ?? null) === $pool,
    'Eltért az írásbeli kérdéskészlet vagy eredmény.');
$written['writtenPool']['size'] = 880;
check(saveAttempt($written) === $writtenResult && readAttempt($written['id']) === $writtenResult,
    'Az ismételt mentés felülírta az indításkori készletet.');
$writtenProgress = progress();
check(in_array($writtenItems[0]['id'], $writtenProgress['seen'], true), 'A mentett írásbeli feladat kimaradt a haladásból.');
$written['id'] = '00000000-0000-4000-8000-000000000007';
unset($written['writtenPool']);
check(!isset(saveAttempt($written)['writtenPool']), 'Az indításkori készlet nélküli kör kitöltött készletet kapott.');
$writtenHistory = array_column(progress()['history'], null, 'id');
check(($writtenHistory[$writtenResult['id']]['writtenPool'] ?? null) === $pool && !isset($writtenHistory[$written['id']]['writtenPool']),
    'Az előzmények eltérő indításkori készletet vagy korábbi körhöz tartozó becslést mutatnak.');
$written['writtenPool'] = ['size' => 9, 'matchedKeys' => 1099];
try {
    saveAttempt($written);
    throw new RuntimeException('A feladatok számánál kisebb kérdéskészlet menthető.');
} catch (InvalidArgumentException $error) {
    check($error->getMessage() === 'Érvénytelen írásbeli kérdéskészlet.', 'Eltérő hiba az érvénytelen kérdéskészletnél.');
}

$anatomy = array_values(array_filter(cards(), fn (array $card): bool => $card['lesson'] === 'anatomia'));
$shortTopic = ['id' => '00000000-0000-4000-8000-000000000033', 'mode' => 'test',
    'items' => array_map(fn (array $card): array => ['id' => $card['id'], 'answer' => $card['answer']], $anatomy),
    'writtenPool' => ['size' => count($anatomy), 'matchedKeys' => catalogue()['audit']['matchedKeys'],
        'topic' => study()['lessons']['anatomia']['title']]];
$shortTopicResult = saveAttempt($shortTopic);
check($shortTopicResult['correct'] === 7 && $shortTopicResult['total'] === 7
    && ($shortTopicResult['writtenPool'] ?? null) === $shortTopic['writtenPool'] && readAttempt($shortTopic['id']) === $shortTopicResult,
    'A hétkérdéses témakör mentett eredménye eltér.');
$unscoped = $mixed = $shortTopic;
unset($unscoped['writtenPool']);
$mixed['items'][0] = $writtenItems[0];
foreach ([$unscoped, $mixed] as $invalidTopic) {
    try {
        saveAttempt($invalidTopic);
        throw new RuntimeException('A hibás rövid témakör menthető.');
    } catch (InvalidArgumentException) {
        // A rövid körhöz indításkori témakör és egyező leckék kellenek.
    }
}

$independent = array_values(array_filter(cards(), fn (array $card): bool =>
    $card['kind'] === 'other' && writtenQuestionId($card['id']) === $card['id']));
if ($independent !== []) {
    $own = $independent[0];
    $chamber = array_values(array_filter(cards(), fn (array $card): bool => $card['kind'] === 'test'));
    $seenBeforeMixedTests = progress()['seen'];
    foreach (['test' => 10, 'mock' => 50] as $mode => $size) {
        $items = array_map(fn (array $card): array => ['id' => $card['id'], 'answer' => $card['answer']],
            [$own, ...array_slice($chamber, 0, $size - 1)]);
        $poolWithOwn = ['size' => $size, 'matchedKeys' => $size - 1, 'ownQuestions' => 1];
        $mixedResult = saveAttempt(['id' => sprintf('00000000-0000-4000-8000-%012d', 40 + $size),
            'mode' => $mode, 'items' => $items, 'writtenPool' => $poolWithOwn]);
        check($mixedResult['correct'] === $size && $mixedResult['total'] === $size
            && ($mixedResult['writtenPool'] ?? null) === $poolWithOwn
            && ($mixedResult['items'][0]['card'] ?? null) === $own,
            'A saját kérdés pontja, a kérdéskészlet vagy a visszanézhető adat eltér a közös tesztben.');
    }
    $newlySeen = array_flip(array_diff(progress()['seen'], $seenBeforeMixedTests));
    check(isset($newlySeen[$own['id']]), 'A saját kérdés kimaradt a haladásból.');
}

$references = array_values(array_filter(cards(), fn (array $card): bool => writtenQuestionId($card['id']) !== $card['id']));
if ($references !== []) {
    $reference = $references[0];
    $legacy = saveAttempt(['id' => '00000000-0000-4000-8000-000000000039', 'mode' => 'other',
        'items' => [['id' => $reference['id'], 'answer' => $reference['answer']]]]);
    $seen = progress()['seen'];
    check($legacy['correct'] === 1 && readAttempt($legacy['id']) === $legacy
        && in_array(writtenQuestionId($reference['id']), $seen, true) && !in_array($reference['id'], $seen, true),
        'A korábbi saját kör visszanézése vagy a hivatkozott kamarai tétel számlálása eltér.');
    $duplicateItems = $writtenItems;
    $duplicateItems[0] = ['id' => $reference['id'], 'answer' => $reference['answer']];
    try {
        saveAttempt(['id' => '00000000-0000-4000-8000-000000000040', 'mode' => 'test', 'items' => $duplicateItems]);
        throw new RuntimeException('A kamarai kérdés másolata bekerülhetett a közös tesztbe.');
    } catch (InvalidArgumentException $error) {
        check($error->getMessage() === 'Érvénytelen feladat.', 'A kamarai hivatkozás ellenőrzése eltér.');
    }
}

$oralCheck = ['number' => 4, 'checks' => [true, false, null, true, null]];
saveOral(['number' => 4, 'complete' => true]);
saveOralCheck($oralCheck);
saveOralCheck($oralCheck);
$oralProgress = progress();
check($oralProgress['oral'] === [4] && $oralProgress['oralChecks'] === [4 => $oralCheck['checks']],
    'A szóbeli önellenőrzés mentése felülírta az átnézett állapotot vagy hibásan ismétlődött.');
$oralCheck['checks'][0] = null;
$oralCheck['checks'][2] = true;
saveOralCheck($oralCheck);
saveOral(['number' => 4, 'complete' => false]);
check(progress()['oral'] === [] && progress()['oralChecks'] === [4 => $oralCheck['checks']],
    'A szóbeli önellenőrzés és az átnézés visszavonása összekeveredett.');
saveOralCheck(['number' => 4, 'checks' => [false, null, null, null, null], 'parts' => [1]]);
saveOralCheck(['number' => 4, 'checks' => [null, true, null, null, null], 'parts' => [2, 4]]);
check(progress()['oralChecks'][4] === [false, true, true, null, null],
    'A részleges önellenőrzés felülírta egy másik alkérdés jelölését.');
foreach ([
    ['number' => 51, 'checks' => $oralCheck['checks']],
    ['number' => 4, 'checks' => [true, true, true, true]],
    ['number' => 4, 'checks' => [true, false, null, 'true', true]],
    ['number' => 4, 'checks' => $oralCheck['checks'], 'parts' => [1, 1]],
    ['number' => 4, 'checks' => $oralCheck['checks'], 'parts' => [6]],
] as $invalidCheck) {
    try {
        saveOralCheck($invalidCheck);
        throw new RuntimeException('Érvénytelen szóbeli önellenőrzés menthető.');
    } catch (InvalidArgumentException $error) {
        check($error->getMessage() === 'Érvénytelen szóbeli önellenőrzés.', 'Eltérő hiba a szóbeli önellenőrzésnél.');
    }
}

$activityDate = localNow()->setTime(0, 0);
$yesterday = $activityDate->modify('-1 day');
$activity = progress();
check($activity['activityDay'] === $activityDate->format('Y-m-d')
    && $activity['streakThrough'] === $activity['activityDay'] && $activity['today'] > 0,
    'A mai gyakorlás dátuma vagy sorozata hiányzik.');

$moveAttempts = database()->prepare('UPDATE attempts SET completed_at = ?');
$moveAttempts->execute([$yesterday->format(DATE_ATOM)]);
$activity = progress();
check($activity['today'] === 0 && $activity['streak'] === 1 && $activity['streakThrough'] === $yesterday->format('Y-m-d'),
    'A tegnapi gyakorlás vagy az aktív sorozat dátuma eltér.');
$moveAttempts->execute([$yesterday->modify('-1 day')->format(DATE_ATOM)]);
$activity = progress();
check($activity['today'] === 0 && $activity['streak'] === 0 && $activity['streakThrough'] === null,
    'A megszakadt sorozat továbbra is aktív.');

$mockCards = array_values(array_filter(cards(), fn(array $card): bool => $card['kind'] === 'test'
    && in_array($card['lesson'], ['anatomia', 'vizi', 'madarak'], true) && (int) substr($card['id'], 2) < 150));
$blankMock = [
    'id' => '00000000-0000-4000-8000-000000000020',
    'mode' => 'mock',
    'items' => array_map(fn(array $card): array => ['id' => $card['id'], 'answer' => ''], array_slice($mockCards, 0, 50)),
];
$blankMockResult = saveAttempt($blankMock);
check($blankMockResult['correct'] === 0 && $blankMockResult['total'] === 50 && $blankMockResult['xp'] === 0,
    'Az üres próba pontja vagy XP-je eltér.');
$blankActivity = progress();
check($blankActivity['today'] === 0 && $blankActivity['streak'] === 0 && $blankActivity['xp'] === $activity['xp']
    && $blankActivity['total'] === $activity['total'] + 1 && $blankActivity['history'][0]['id'] === $blankMock['id'],
    'Az üres próba bekerült a napi célba vagy hiányzik az előzményekből.');

$legacyXp = database()->prepare('UPDATE attempts SET xp = 5 WHERE id = ?');
$legacyXp->execute([$blankMock['id']]);
check(progress()['history'][0]['xp'] === 0 && progress()['xp'] === $activity['xp']
    && readAttempt($blankMock['id']) === $blankMockResult && saveAttempt($blankMock) === $blankMockResult,
    'Régi üres kör vagy ismételt beküldés eltérően jelenik meg.');

$wrongMock = array_replace($blankMock, ['id' => '00000000-0000-4000-8000-000000000021']);
$wrongOptions = array_values(array_diff($mockCards[0]['options'] ?? [], [$mockCards[0]['answer']]));
$wrongMock['items'][0]['answer'] = $wrongOptions[0] ?? throw new RuntimeException('Hiányzik a téves válaszlehetőség.');
check(saveAttempt($wrongMock)['xp'] === 5, 'A hibás, de megadott írásbeli válasz nem számít gyakorlásnak.');
$onlyAge = ['id' => '00000000-0000-4000-8000-000000000022', 'mode' => 'review',
    'items' => [['id' => $agePhotos[0]['id'], 'answer' => '', 'ageAnswer' => $agePhotos[0]['ageGroup']]]];
$onlyRule = ['id' => '00000000-0000-4000-8000-000000000023', 'mode' => 'review',
    'items' => [['id' => $allSeasonItems[0]['id'], 'answer' => '', 'seasonRuleAnswer' => 'Próbaválasz.']]];
check(saveAttempt($onlyAge)['xp'] === 5 && saveAttempt($onlyRule)['xp'] === 5,
    'Az önálló korcsoport- vagy jogi válasz nem számít gyakorlásnak.');
$answeredActivity = progress();
check($answeredActivity['today'] === 3 && $answeredActivity['streak'] === 1
    && $answeredActivity['xp'] === $activity['xp'] + 15, 'A tényleges napi gyakorlás vagy XP eltér.');

echo "Rendben: tananyag és forráshivatkozások, pontozás, korcsoport, idény- és szóbeli önellenőrzés, írásbeli kérdéskészlet és rövid témakör, régi válasz és kör, ismételt mentés, időrend, visszanézés és napi sorozat.\n";
echo 'Általános leckével megjelenő írásbeli kérdések: ' . formatCount($writtenWithGeneralLesson) . ".\n";
