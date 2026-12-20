import unittest
from unittest.mock import patch
from xml.etree.ElementTree import fromstring

import convert


class WorkbookTests(unittest.TestCase):
    def test_missing_header(self):
        sheet = fromstring('<sheet><row><c r="A1"><v>Rank</v></c></row></sheet>')
        with patch.object(convert, 'xml', return_value=sheet):
            with self.assertRaisesRegex(ValueError, 'missing.*German'):
                list(convert.rows('Vocabulary', ['German']))

    def test_duplicate_rank(self):
        row = [1, 'hier', 'here', 'Adverb', '', '', 'A1', 'Places', '', '']
        with patch.object(convert, 'rows', return_value=[row, row]):
            with self.assertRaisesRegex(ValueError, 'Invalid entry 1'):
                convert.convert()

    def test_mismatched_subject(self):
        with self.assertRaisesRegex(ValueError, 'subjects'):
            convert.tense_data('gehen', ['gehe'], ['Ich bin gegangen.', 'Er ging.', 'Ich werde gehen.'])

    def test_reflexive(self):
        forms = ['freue mich', 'freust dich', 'freut sich', 'freuen uns', 'freut euch', 'freuen sich']
        result = convert.tense_data('sich freuen', forms,
                                    ['Ich habe mich gefreut.', 'Ich freute mich.', 'Ich werde mich freuen.'])
        self.assertEqual(result['pastForms'][1], 'freutest dich')
        self.assertEqual(result['participle'], 'gefreut')

    def test_separable(self):
        result = convert.tense_data('aufstehen', ['stehe auf', 'stehst auf'],
                                    ['Ich bin früh aufgestanden.', 'Ich stand früh auf.', 'Ich werde früh aufstehen.'])
        self.assertEqual(result['pastForms'][1], 'standest auf')
        self.assertEqual(result['auxiliary'], 'sein')
