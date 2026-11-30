"""A személyes kérdésforrás regressziópróbái. Futtatás: python3 tools/test_other_questions.py"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from other_questions import read_other
from word_source import WORD


class OtherQuestionsTest(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.official = [{'id': 'q-416', 'prompt': 'Példa', 'options': ['A', 'B', 'C'], 'correct': 2}]
        self.species = {'scientific': 'Lutra lutra', 'options': ['Vidra', 'Borz', 'Róka'], 'correct': 'a'}

    def save_json(self, *rows):
        (self.root / 'other.json').write_text(json.dumps({'other': rows}), encoding='utf-8')

    def save_word(self, *lines):
        doc = ET.Element(WORD + 'document')
        body = ET.SubElement(doc, WORD + 'body')
        for line in lines:
            p = ET.SubElement(body, WORD + 'p')
            ET.SubElement(ET.SubElement(p, WORD + 'r'), WORD + 't').text = line
        with ZipFile(self.root / 'other.docx', 'w') as archive:
            archive.writestr('word/document.xml', ET.tostring(doc, encoding='utf-8'))

    def read(self):
        return read_other(self.root, self.official)

    def test_json_and_appended_word_agree(self):
        self.save_json(self.species)
        expected, = self.read()
        self.save_json({'omvk': 416})
        self.save_word('A Word eredeti szövege', 'OTHER', 'FAJ | Lutra lutra | Vidra | Borz | Róka | a')
        reference, species = self.read()
        self.assertEqual(species, expected)
        self.assertEqual(reference['options'], self.official[0]['options'])
        self.assertEqual(reference['correct'], 2)
        self.assertEqual(species['options'][species['correct']], 'Vidra')

    def test_duplicate_between_sources(self):
        self.save_json({'omvk': 416})
        self.save_word('OTHER', 'OMVK | 416')
        with self.assertRaisesRegex(ValueError, 'other.docx, 2'):
            self.read()

    def test_invalid_records(self):
        for row in [{'omvk': 9999}, {**self.species, 'correct': 'x'},
                    {**self.species, 'options': ['Vidra', 'vidra', 'Borz']}]:
            with self.subTest(row=row), self.assertRaisesRegex(ValueError, 'other.json, 1'):
                self.save_json(row)
                self.read()
        self.save_json()
        self.save_word('OTHER', 'hibás sor')
        with self.assertRaisesRegex(ValueError, 'other.docx, 2'):
            self.read()

    def test_empty_list(self):
        self.assertEqual(self.read(), [])
        self.save_json()
        self.save_word('OTHER')
        self.assertEqual(self.read(), [])


if __name__ == '__main__':
    unittest.main()
