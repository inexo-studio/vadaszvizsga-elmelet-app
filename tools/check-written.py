"""Check the official written catalogue against the original Word edition."""

import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import tarfile

from export_written_exam import SOURCE, SUPPORTED_EDITION_HASHES
from word_source import ANSWER, OPTION, QUESTION, ROOT, format_count, read_paragraphs


def read_source():
    if sha256(SOURCE.read_bytes()).hexdigest() not in SUPPORTED_EDITION_HASHES:
        raise ValueError('A Word-fájl nem egyezik az ellenőrzött 2025-ös kiadással.')
    rows = read_paragraphs(SOURCE)
    divider = rows.index('Megoldások')
    questions = {}
    number = None
    for row in rows[:divider]:
        if match := QUESTION.fullmatch(row):
            number = int(match[1])
            if number != len(questions) + 1:
                raise ValueError(f'Váratlan sorszám a Wordben · {format_count(number)}.')
            questions[number] = (match[2], [])
        elif number is not None and (option := OPTION.fullmatch(row)):
            options = questions[number][1]
            if len(options) >= 3 or option[1].lower() != 'abc'[len(options)]:
                raise ValueError(f'Váratlan válaszsorrend a Wordben · {format_count(number)}.')
            options.append(option[2])
    if len(questions) != 1103 or any(len(set(options)) != 3 for _, options in questions.values()):
        raise ValueError('A Word kérdéssora vagy a három válaszlehetőség hiányos.')

    keys = defaultdict(list)
    key_rows = []
    for row in filter(None, rows[divider + 1:]):
        match = ANSWER.fullmatch(row)
        if match is None:
            raise ValueError(f'Érvénytelen kulcssor a Wordben · {format_count(len(key_rows) + 1)}. sor.')
        number = int(match[1])
        keys[number].append('abc'.index(match[2].lower()))
        key_rows.append({'number': number, 'text': row})
    return questions, keys, key_rows


def records_by_number(records):
    result = {}
    for record in records:
        identifier = record['id']
        number = int(identifier.removeprefix('q-'))
        if identifier != f'q-{number}' or number in result:
            raise ValueError(f'Érvénytelen vagy ismétlődő katalógussorszám · {format_count(number)}.')
        result[number] = record
    return result


def check_catalogue(catalogue, questions, keys, key_rows):
    scored = records_by_number(catalogue['questions'])
    ungraded = records_by_number(catalogue['ungradedQuestions'])
    matched = {number for number in questions if len(set(keys.get(number, ()))) == 1}
    if scored.keys() - matched:
        numbers = ', '.join(map(format_count, sorted(scored.keys() - matched)))
        raise ValueError(f'Forráskulcs nélküli pontozott sorszámok · {numbers}.')
    if ungraded.keys() != questions.keys() - matched:
        raise ValueError('A pontozatlan sorszámok eltérnek a Word kulcshibáinak sorszámaitól.')

    for number, record in (scored | ungraded).items():
        prompt, options = questions[number]
        if record['prompt'] != prompt:
            raise ValueError(f'Eltér a kérdés szövege · {format_count(number)}.')
        if record['options'] != options:
            raise ValueError(f'Eltér a válaszlehetőség vagy az A/B/C-sorrend · {format_count(number)}.')
        if record['origin'] != f'OMVK 2025 · {number}. kérdés':
            raise ValueError(f'Eltér a kamarai forrásjelölés · {format_count(number)}.')
        if number in scored:
            if type(record['correct']) is not int or record['correct'] != keys[number][0]:
                raise ValueError(f'Eltér a helyes válasz · {format_count(number)}.')
        else:
            expected_row = key_rows[number - 1] if number not in keys and number <= len(key_rows) else None
            if 'correct' in record or record.get('keyRowAtPosition') != expected_row:
                raise ValueError(f'Eltér a pontozatlan kérdés kulcshibája · {format_count(number)}.')

    states = dict.fromkeys(map(str, questions), 'source')
    states.update((str(number), 'practice') for number in scored)
    states.update((str(number), 'key') for number in ungraded)
    expected_audit = {
        'bankQuestions': len(questions),
        'keyRows': len(key_rows),
        'matchedKeys': len(matched),
        'missingKeys': sorted(questions.keys() - keys.keys()),
        'extraKeys': sorted(keys.keys() - questions.keys()),
        'duplicateKeys': sorted(number for number, answers in keys.items() if len(answers) > 1),
        'conflictingKeys': sorted(number for number, answers in keys.items() if len(set(answers)) > 1),
        'questionStates': states,
    }
    for field, expected in expected_audit.items():
        if catalogue['audit'].get(field) != expected:
            raise ValueError(f'Eltér a katalógus leltára · {field}.')
    return len(scored), len(matched) - len(scored), len(ungraded)


def load_catalogue(archive):
    if archive is None:
        return json.loads((ROOT / 'data' / 'catalog.json').read_text(encoding='utf-8'))
    with tarfile.open(archive) as bundle:
        entry = bundle.getmember('./data/catalog.json')
        if not entry.isfile():
            raise ValueError('A csomagolt katalógus nem szokásos fájl.')
        with bundle.extractfile(entry) as catalogue:
            return json.load(catalogue)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, help='A telepítőarchívum ellenőrzése kibontás nélkül.')
    parser.add_argument('--require-complete', action='store_true', help='Hibajelzés, amíg kulcsos tétel marad a leltárban.')
    args = parser.parse_args()
    try:
        questions, keys, key_rows = read_source()
        scored, inventory, ungraded = check_catalogue(load_catalogue(args.archive), questions, keys, key_rows)
    except (ValueError, OSError, KeyError, TypeError, tarfile.TarError) as error:
        parser.exit(1, f'Az írásbeli ellenőrzés hibát talált. {error}\n')
    print(f'{args.archive or "Helyi katalógus"} · {format_count(len(questions))} sorszám · '
          f'{format_count(scored)} pontozható · {format_count(inventory)} csak leltári · '
          f'{format_count(ungraded)} kulcshibás. A tárolt kérdések egyeznek a Worddel.')
    if args.require_complete and inventory:
        parser.exit(1, 'A pontozható írásbeli készlet még hiányos.\n')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
