"""Személyes fajismereti kérdések és kamarai válogatások beolvasása."""
import json
import re
from hashlib import sha256

from word_source import format_count, read_paragraphs


def appendix_rows(path):
    paragraphs = read_paragraphs(path)
    headings = [i for i, value in enumerate(paragraphs) if value.casefold() == 'other']
    if len(headings) != 1:
        raise ValueError(f'{path.name}: pontosan egy OTHER című bekezdés szükséges.')
    for i, line in enumerate(paragraphs[headings[0] + 1:], headings[0] + 2):
        if not line:
            continue
        parts = [part.strip() for part in line.split('|')]
        if len(parts) == 2 and parts[0] == 'OMVK' and parts[1].isascii() and parts[1].isdecimal():
            yield i, {'omvk': int(parts[1])}
        elif len(parts) == 6 and parts[0] == 'FAJ':
            yield i, {'scientific': parts[1], 'options': parts[2:5], 'correct': parts[5]}
        else:
            raise ValueError(f'{path.name}, {format_count(i)}. bekezdés: ismeretlen vagy hiányos sor.')


def make_card(row, official):
    if not isinstance(row, dict):
        raise ValueError('A kérdés adatait objektumként add meg.')
    if set(row) == {'omvk'}:
        number = row['omvk']
        if type(number) is not int or f'q-{number}' not in official:
            raise ValueError('A sorszámhoz nincs pontozható kamarai kérdés az alkalmazásban.')
        return {**official[f'q-{number}'], 'id': f'other-q-{number}'}
    if set(row) != {'scientific', 'options', 'correct'}:
        raise ValueError('A fajkérdés mezői: scientific, options, correct.')
    name, options, key = row['scientific'], row['options'], row['correct']
    if not isinstance(name, str) or not re.fullmatch(r'[A-Z][a-z]+ [a-z]+(?:-[a-z]+)?', name) or len(name) > 80:
        raise ValueError('A tudományos nevet két taggal add meg, például Capreolus capreolus.')
    if not isinstance(options, list) or len(options) != 3 or not all(
        isinstance(s, str) and len(s) <= 65 and re.fullmatch(r'[^\W\d_]+(?:[ -][^\W\d_]+){0,3}', s)
        for s in options
    ) or len({s.casefold() for s in options}) != 3:
        raise ValueError('Három különböző magyar fajnév szükséges.')
    if key not in ('a', 'b', 'c'):
        raise ValueError('A helyes válasz betűjele a, b vagy c lehet.')
    digest = sha256(json.dumps([name, options, key], ensure_ascii=False).encode()).hexdigest()[:24]
    return {'id': f'other-faj-{digest}', 'prompt': f'Melyik faj tudományos neve {name}?',
            'options': options, 'correct': 'abc'.index(key), 'origin': 'Saját fajismereti kérdés', 'lesson': 'egyeb'}


def read_other(directory, questions):
    official = {q['id']: q for q in questions}
    inputs = []
    path = directory / 'other.json'
    if path.exists():
        try:
            source = json.loads(path.read_text(encoding='utf-8'))
        except json.JSONDecodeError as exc:
            raise ValueError(f'{path.name}: {exc}') from exc
        if not isinstance(source, dict) or set(source) != {'other'} or not isinstance(source['other'], list):
            raise ValueError('other.json: az other mező értéke lista legyen.')
        inputs.append((path.name, enumerate(source['other'], 1)))
    word = directory / 'other.docx'
    if word.exists():
        inputs.append((word.name, appendix_rows(word)))
    cards = []
    seen = set()
    for filename, rows in inputs:
        for i, row in rows:
            try:
                card = make_card(row, official)
                identity = row.get('scientific', card['id'])
                if identity in seen:
                    raise ValueError('A faj vagy kamarai sorszám már szerepel az Egyéb listában.')
            except ValueError as exc:
                raise ValueError(f'{filename}, {format_count(i)}. tétel: {exc}') from exc
            seen.add(identity)
            cards.append(card)
    return cards
