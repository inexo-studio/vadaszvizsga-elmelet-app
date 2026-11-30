"""A 2025-ös kamarai írásbeli kérdésbank önálló JSON-exportja."""
import argparse
from collections import Counter
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
import json

from word_source import ANSWER, DOWNLOADS, OPTION, QUESTION, ROOT, read_paragraphs

SOURCE = DOWNLOADS / 'A_vadaszvizsga_irasbeli_tesztkerdesei_es_kepanyaga_2025_HONLAPRA.docx'
EDITION_HASH = 'f702c475c6427544aad34ff766a2ed8d606ae486f8960679c1a5878d20daa581'
# Ugyanaz a kiadás a négy megoldókulcssor javított sorszámával.
CORRECTED_EDITION_HASH = '939e658b75ca763edaa79f339af60ad7671482f95adaca7f4e4a4fc6d6f75628'
SUPPORTED_EDITION_HASHES = frozenset({EDITION_HASH, CORRECTED_EDITION_HASH})
# Ebben a kiadásban ezek a tételek csak kérdésszöveggel szerepelnek az exportban.
STEM_ONLY = {
    182, 184, 369, 390, 401, 420, 423, 424, 449, 455, 456, 463, 464, 465,
    568, 594, 616, 634, 650, 706, 708, 712, 722, 723, 725, 726, 728, 736,
    742, 745, 746, 750, 841, 842, 846, 847, 848, 849, 850, 851, 854, 855,
    858, 859, 860, 862, 880, 884, 885, 890, 892, 893,
}


def export(source):
    digest = sha256(source.read_bytes()).hexdigest()
    if digest not in SUPPORTED_EDITION_HASHES:
        raise ValueError('Az export az ellenőrzött 2025-ös HONLAPRA kiadást és a javított példányt fogadja el.')
    paragraphs = read_paragraphs(source)
    divider = paragraphs.index('Megoldások')
    key_lines = [line for line in paragraphs[divider + 1:] if line]
    keys = {}
    for line in key_lines:
        match = ANSWER.fullmatch(line)
        if not match:
            raise ValueError(f'Ismeretlen kulcssor: {line}')
        number, letter = int(match[1]), match[2].lower()
        if number in keys and keys[number] != letter:
            raise ValueError(f'Ellentmondó kulcs: {number}')
        keys[number] = letter

    questions = []
    topic = None
    for line in filter(None, paragraphs[2:divider]):
        if match := QUESTION.fullmatch(line):
            number = int(match[1])
            question = dict(sorszam=number, temakor=topic, kerdes=match[2], valaszok=None,
                            helyes_valasz=None)
            questions.append(question)
            if number in STEM_ONLY:
                question.update(allapot='reszleges_export', megjegyzes=(
                    'Az exportból kimaradtak a válaszlehetőségek és a megoldás. A forrás tartalmazza őket.'
                ))
                continue
            question['valaszok'] = {}
            if number in keys:
                question.update(helyes_valasz=keys[number], allapot='teljes')
            else:
                question.update(allapot='forras_kulcshiba', kulcssor_a_helyen=key_lines[number - 1],
                                megjegyzes=f'A kulcsból hiányzik a(z) {number}. sorszám.')
        elif match := OPTION.fullmatch(line):
            choices = questions[-1]['valaszok']
            if choices is not None:
                choices[match[1].lower()] = match[2]
        else:
            topic = line

    if [q['sorszam'] for q in questions] != list(range(1, 1104)):
        raise ValueError('Hiányos kérdéssor.')
    for q in questions:
        if q['valaszok'] is not None and list(q['valaszok']) != list('abc'):
            raise ValueError(f"Hiányos válaszsor: {q['sorszam']}")
    return dict(forras=source.name, forras_sha256=digest,
                osszesites=Counter(q['allapot'] for q in questions), kerdesek=questions)


def format_count(count: int) -> str:
    return f'{count:,}'.replace(',', '\u00a0')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'data' / 'omvk-irasbeli-2025.json',
                        help='A kimeneti JSON-fájl útvonala.')
    args = parser.parse_args()
    if args.output.suffix.lower() != '.json':
        parser.error('A kimeneti fájl kiterjesztése .json legyen.')
    result = export(SOURCE)
    with NamedTemporaryFile(mode='w', encoding='utf-8', dir=args.output.parent, delete=False) as tmp:
        temp_path = Path(tmp.name)
    try:
        temp_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        temp_path.replace(args.output)
    finally:
        temp_path.unlink(missing_ok=True)
    print(f'{args.output} · {format_count(len(result["kerdesek"]))} kérdés')


if __name__ == '__main__':
    main()
