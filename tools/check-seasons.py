"""Compare the app's seasons with the NJT text for the exam date."""

import argparse
import hashlib
from datetime import date
from html import unescape
import json
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen

from word_source import ROOT, format_count

MONTHS = 'január február március április május június július augusztus szeptember október november december'.split()
# Normalized text of the provisions referenced by the season and species notes.
PROVISION_HASHES = (
    ('1. §', 'SZ1', 'SZ2', '9df0136e3761dcb14a9c0b77cda1a680edd4e6ed0e890b68dc397bbceea300f6'),
    ('27. §', 'SZ27', 'SZ27A', 'a3a04e6ce1afb566b9d0b48b80753ab4873d6bfb40b6921a105fd5822dff443f'),
    ('27/A. §', 'SZ27A', 'SZ28', 'f1ec8887e5a03337b218d39d10f78ae58a2ace5023e9d0bba0f98ababd76271c'),
    ('5. melléklet I. rész', 'RR3248', 'RR1545', '2dccba6ee4d402e6f171d25fffa8dda5a0edee49c0dc2826687aec3027c86e38'),
    ('5. melléklet II. rész', 'RR1545', 'RR3270', '1501b969d79950ef4fa3020e30e03d3c5b3e3ff436567afec63f76738e8befcc'),
)
THEORY_HASH = 'c7503d86798fed09f57d9138fad7c4984be17049a6d826e8524ab9e665ba94b4'
THEORY_SETTINGS = {
    'Írásbeli teszt': [50, 3000, 40],
    'Idénypróba': [10, 9],
    'Képes próba': [15, 20, {'trophy': 5, 'tarvad': 3, 'small': 4, 'protected': 2, 'strict': 1}],
    'Szóbeli tételek': [50, 15],
}


def plain_text(html):
    html = re.sub(r'<sup\b[^>]*>.*?</sup>', '', html, flags=re.IGNORECASE | re.DOTALL)
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', html)).split())


def day_code(text):
    month_name, day_text = text.split(' ', 1)
    month = MONTHS.index(month_name) + 1
    if day_text == 'utolsó napja':
        return f'{month:02}-end'
    day = int(day_text.rstrip('.'))
    date(2000, month, day)
    return f'{month:02}-{day:02}'


def period_code(text):
    if text == 'egész évben':
        return 'all'
    if text == 'vadászati idény nélkül':
        return 'none'
    periods = []
    for period in text.split(';'):
        first, last = re.split(r'\s+[–—-]\s+', period.strip())
        periods.append(f'{day_code(first)}|{day_code(last)}')
    return ';'.join(sorted(periods))


def annex_seasons(source):
    start = source.index('I. Vadászati idények')
    table = source[start:source.index('</table>', start)]
    seasons = {}
    group = species = ''
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', table, flags=re.IGNORECASE | re.DOTALL):
        cells = [plain_text(cell) for cell in re.findall(r'<td\b[^>]*>(.*?)</td>', row, flags=re.IGNORECASE | re.DOTALL)]
        if not cells:
            continue
        number, name, *period = cells
        if not period:
            if re.match(r'^[abc]\) ', name):
                group, species = name[0], ''
            elif name.startswith('Az a), b) és c) pontokban'):
                break
            elif group == 'a':
                species = name
            else:
                raise ValueError(f'Ismeretlen idénytáblázati sor · {format_count(number)}')
            continue
        if len(period) != 1 or not group or (group == 'a' and not species):
            raise ValueError(f'Ismeretlen idénytáblázati sor · {format_count(number)}')
        if group == 'a':
            name = name.removesuffix(' (első felrakás)')
            if name.casefold() != species.casefold():
                first, separator, last = name.rpartition(', ')
                name = f'{species} · {first} és {last}' if separator else f'{species} · {name}'
            names = [name]
        else:
            names = name.split(', ')
        try:
            answer = period_code(period[0])
        except ValueError as error:
            raise ValueError(f'Értelmezhetetlen időszak az idénytáblázatban · {format_count(number)}. sor') from error
        for species_name in names:
            key = species_name.casefold()
            if key in seasons:
                raise ValueError(f'Ismétlődő idénybejegyzés · {species_name}')
            seasons[key] = answer
    if not seasons:
        raise ValueError('Az 5. melléklet országos idénytáblázata üres vagy hiányzik.')
    return seasons


def section_hash(source, start_anchor, end_anchor):
    start = source.index(f'<span class="jhId" id="{start_anchor}">')
    end = source.index(f'<span class="jhId" id="{end_anchor}">', start)
    return hashlib.sha256(plain_text(source[start:end]).encode()).hexdigest()


def read_version(source, expected_title, exam_date):
    title = re.search(r'<h1\b[^>]*\bjogszabalyMainTitle\b[^>]*>(.*?)</h1>', source, flags=re.DOTALL)
    if not title or plain_text(title[1]) != expected_title:
        raise ValueError(f'A megadott forrás címe eltér a keresett rendelettől · {expected_title}')
    version = re.search(r'<div class="hataly">\s*(\d{4})\.(\d{2})\.(\d{2})\.\s*</div>', source)
    if not version:
        raise ValueError(f'Az NJT-szöveg időállapota hiányzik · {expected_title}')
    effective_date = date(*map(int, version.groups()))
    if effective_date > exam_date:
        raise ValueError(f'Az NJT-szöveg időállapota későbbi a vizsganapnál · {expected_title}')
    return effective_date


def version_label(effective_date):
    return f'{effective_date.year}. {MONTHS[effective_date.month - 1]} {effective_date.day}.'


def theory_differences(source, exam_date, app_version, settings):
    effective_date = read_version(source, '19/2022. (VII. 29.) AM rendelet', exam_date)
    start = source.index('1.2. Elméleti vizsgarész')
    end = source.index('2. A VADÁSZÍJJAL VALÓ VADÁSZATRA FELJOGOSÍTÓ', start)
    digest = hashlib.sha256(plain_text(source[start:end]).encode()).hexdigest()
    differences = [name for name, expected in THEORY_SETTINGS.items() if settings.get(name) != expected]
    if digest != THEORY_HASH:
        differences.append('az elméleti vizsga szabályszövege')
    if app_version != version_label(effective_date):
        differences.append(f'az elméleti időállapot · app {app_version} · NJT {version_label(effective_date)}')
    return effective_date, differences


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--snapshot', type=Path, help='Korábban mentett, dátumozott NJT HTML használata.')
    parser.add_argument('--theory', action='store_true', help='A vizsgarendelet elméleti részét is ellenőrzi.')
    parser.add_argument('--theory-snapshot', type=Path, help='Az elméleti vizsgarendelet mentett, dátumozott NJT HTML-je.')
    args = parser.parse_args()
    try:
        study, modes, oral_ticket_count = json.loads(subprocess.check_output([
            'php', '-r', 'require $argv[1]; echo json_encode([array_intersect_key(study(), array_flip('
            '["examAt", "seasonVersion", "seasonRows", "theoryVersion", "photoExamMix", "oralPreparationMinutes"])), '
            'modes(), count(study()["oralStudy"]["tickets"])]);',
            str(ROOT / 'src' / 'app.php'),
        ]))
        exam_date = date.fromisoformat(study['examAt'][:10])
        app_version, rows = study['seasonVersion'], study['seasonRows']
        url = f'https://njt.jog.gov.hu/eli/R/2004/FVM/79/{exam_date}/html'
        if args.snapshot:
            source = args.snapshot.read_text(encoding='utf-8')
        else:
            with urlopen(url, timeout=15) as response:
                source = response.read().decode('utf-8')
        effective_date = read_version(source, '79/2004. (V. 4.) FVM rendelet', exam_date)
        source_version = version_label(effective_date)
        official = annex_seasons(source)
        local = {name.casefold(): ';'.join(sorted(period.split(';'))) for name, period in rows}
        if len(local) != len(rows):
            raise ValueError('Az app idénytáblája ismétlődő neveket tartalmaz.')
        changed_provisions = []
        for label, start, end, digest in PROVISION_HASHES:
            try:
                actual = section_hash(source, start, end)
            except ValueError as error:
                raise ValueError(f'A jogszabályrész határa nem található · {label}.') from error
            if actual != digest:
                changed_provisions.append(label)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'Az idényellenőrzés nem futott le. {error}\n')

    source_kind = 'mentett NJT HTML' if args.snapshot else 'vizsganapra lekért NJT HTML'
    print(f'Vizsganap {exam_date} · {source_kind} · időállapot {effective_date}.')
    print(f'Forrás · {args.snapshot if args.snapshot else url}')
    if app_version != source_version:
        print(f'Eltér az appban kiírt jogszabályi időállapot · app {app_version} · NJT {source_version}')
    differences = sorted(name for name in official.keys() | local.keys() if official.get(name) != local.get(name))
    for name in differences:
        print(f'{name} · app {local.get(name, "hiányzik")} · NJT {official.get(name, "hiányzik")}')
    for label in changed_provisions:
        print(f'Eltér az ellenőrzött szöveg · {label}. A kapcsolódó jegyzetek felülvizsgálandók.')
    if app_version != source_version or differences or changed_provisions:
        return 1
    print(f'A kiírt időállapot, mind a {format_count(len(local))} alapidény, az 1., 27. és 27/A. §, '
          'valamint az 5. melléklet I. és II. része egyezik.')
    if args.theory or args.theory_snapshot:
        theory_url = f'https://njt.jog.gov.hu/eli/R/2022/AM/19/{exam_date}/html'
        try:
            if args.theory_snapshot:
                theory_source = args.theory_snapshot.read_text(encoding='utf-8')
            else:
                with urlopen(theory_url, timeout=15) as response:
                    theory_source = response.read().decode('utf-8')
            settings = {
                'Írásbeli teszt': [modes['mock'][field] for field in ('size', 'seconds', 'target')],
                'Idénypróba': [modes['season'][field] for field in ('size', 'target')],
                'Képes próba': [modes['photoTimed']['size'], modes['photoTimed']['each'], study['photoExamMix']],
                'Szóbeli tételek': [oral_ticket_count, study['oralPreparationMinutes']],
            }
            theory_date, changed = theory_differences(theory_source, exam_date, study['theoryVersion'], settings)
        except (KeyError, OSError, ValueError) as error:
            parser.exit(1, f'Az elméleti vizsgaszabály ellenőrzése nem futott le. {error}\n')
        print(f'Elméleti vizsga · időállapot {theory_date} · forrás {args.theory_snapshot or theory_url}')
        for name in changed:
            print(f'Felülvizsgálandó · {name}.')
        if changed:
            return 1
        print('Az elméleti vizsgaszöveg és a négy gyakorló méret- és időbeállításai egyeznek.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
