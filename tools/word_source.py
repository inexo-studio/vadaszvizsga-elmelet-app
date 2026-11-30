"""A kamarai Word-forrás bekezdései és a számozott sorok formátuma."""
from pathlib import Path
import re
from xml.etree import ElementTree
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DOWNLOADS = ROOT / 'research' / 'downloads'
WORD = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
QUESTION = re.compile(r'^(\d+)\s*[.,)]\s*(.+)$', re.S)
OPTION = re.compile(r'^([a-c])\s*[.)]\s*(.+)$', re.I | re.S)
ANSWER = re.compile(r'^(\d+)\.\s*([a-c])$', re.I)


def format_count(count: int) -> str:
    return f'{count:,}'.replace(',', '\u00a0')


def read_paragraphs(source):
    with ZipFile(source) as archive:
        if archive.testzip() is not None:
            raise ValueError('Invalid DOCX archive')
        document = ElementTree.fromstring(archive.read('word/document.xml'))
    spacing = {WORD + 'tab': ' ', WORD + 'br': '\n', WORD + 'cr': '\n'}
    return [
        ''.join((node.text or '') if node.tag == WORD + 't' else spacing.get(node.tag, '')
                for node in paragraph.iter()).strip()
        for paragraph in document.find(WORD + 'body').findall(WORD + 'p')
    ]
