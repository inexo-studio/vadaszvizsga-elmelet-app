<?php

declare(strict_types=1);

return [
    'sample' => true,
    'questions' => [],
    'other' => [
        ['id' => 'other-sample-1', 'prompt' => 'Melyik állat tudományos neve Capreolus capreolus?',
            'options' => ['Gímszarvas', 'Őz', 'Dámszarvas'], 'correct' => 1, 'origin' => 'Saját mintafeladat', 'lesson' => 'nagyvad'],
        ['id' => 'other-sample-2', 'prompt' => 'Milyen élőhelyek megőrzésére jött létre a Ramsari Egyezmény?',
            'options' => ['Vizes élőhelyek', 'Hegyvidéki gyepek', 'Városi parkok'], 'correct' => 0,
            'origin' => 'Saját mintafeladat', 'lesson' => 'vedelem'],
        ['id' => 'other-sample-3', 'prompt' => 'Melyik faj párzási időszakát nevezzük üzekedésnek?',
            'options' => ['Muflon', 'Őz', 'Vaddisznó'], 'correct' => 1, 'origin' => 'Saját mintafeladat', 'lesson' => 'nagyvad'],
    ],
    'ungradedQuestions' => [],
    'photos' => [],
    'audit' => [
        'bankQuestions' => 0, 'matchedKeys' => 0, 'numberedPhotos' => 0, 'missingPhotos' => [],
        'skippedPhotoNumbers' => [], 'missingKeys' => [], 'duplicateKeys' => [], 'extraKeys' => [],
        'conflictingKeys' => [], 'questionStates' => [],
    ],
];
