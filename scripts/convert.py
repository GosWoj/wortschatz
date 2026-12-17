"""Read the four XLSX tables without trusting their column or sheet order."""
import json
import posixpath
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
book = ZipFile(root / 'data/German_1000_Frequency_Words.xlsx')


def xml(path):
    return ET.fromstring(book.read(path))


def string(cell):
    return ''.join(t.text or '' for t in cell.iter('{*}t'))


def check(ok, message):
    if not ok:
        raise ValueError(message)


links = {x.get('Id'): posixpath.normpath(posixpath.join('xl', x.get('Target'))).lstrip('/')
         for x in xml('xl/_rels/workbook.xml.rels')}
sheets = {x.get('name'): links[next(v for k, v in x.items() if k.endswith('}id'))]
          for x in xml('xl/workbook.xml').findall('.//{*}sheet')}
shared = [string(x) for x in xml('xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in book.namelist() else []


def rows(name, headers):
    columns = {}
    for row in xml(sheets[name]).findall('.//{*}row'):
        cells = {}
        for c in row.findall('{*}c'):
            value = c.findtext('{*}v', '')
            if c.get('t') == 's':
                value = shared[int(value)]
            if c.get('t') == 'inlineStr':
                value = string(c)
            cells[re.sub(r'\d+', '', c.get('r'))] = value.strip()
        if not columns:
            if 'Rank' in cells.values():
                columns = {v: k for k, v in cells.items()}
                check(set(headers) <= columns.keys(), f'{name}: missing {set(headers)-columns.keys()}')
        elif any(cells.values()):
            yield [int(cells[columns['Rank']]), *(cells.get(columns[h], '') for h in headers)]
    check(columns, f'{name}: no header')


words = {}
for rank, de, en, kind, article, plural, level, topic, phrase, note in rows('Vocabulary', [
        'German', 'English', 'Word class', 'Noun article', 'Plural (noun)', 'CEFR (est.)',
        'Topic', 'Useful phrase (DE = EN)', 'Usage / related forms']):
    check(rank not in words and all([de, en, kind, level, topic]), f'Invalid entry {rank}')
    check('Noun' not in kind or article and plural, f'Missing noun data {rank}')
    words[rank] = dict(rank=rank, de=de, en=en, kind=kind, article=article, plural=plural,
                       level=level, topic=topic, phrase=phrase, note=note, verbs=[], comparison=None)
check(set(words) == set(range(1, 1001)), 'Expected ranks 1–1000')
examples = {}
for rank, verb, *lines in rows('Other tenses', ['Infinitive', 'Perfekt', 'Präteritum', 'Futur I']):
    check((rank, verb) not in examples and all(lines), f'Invalid examples {rank}')
    examples[rank, verb] = lines
for rank, verb, en, *forms, kind, pattern in rows('Present tense', [
        'Infinitive', 'English', 'ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie',
        'Verb type', 'Grammar / case pattern']):
    word = words[rank]
    check('Verb' in word['kind'] and verb and all(forms), f'Invalid verb {rank}')
    word['verbs'].append(dict(verb=verb, en=en, forms=forms, kind=kind, pattern=pattern,
                              lines=examples.pop((rank, verb))))
check(not examples, 'Unmatched tense examples')
for rank, positive, en, comparative, superlative, note in rows('Comparisons', [
        'Positive / entry', 'English', 'Comparative', 'Superlative', 'Usage note']):
    check(not words[rank]['comparison'] and positive, f'Invalid comparison {rank}')
    words[rank]['comparison'] = dict(positive=positive, en=en, comparative=comparative,
                                     superlative=superlative, note=note)
for rank, word in words.items():
    check(('Verb' in word['kind']) == bool(word['verbs']), f'Missing verb {rank}')
    check(('Adjective' in word['kind']) == bool(word['comparison']), f'Comparison mismatch {rank}')
data = json.dumps([words[i] for i in sorted(words)], ensure_ascii=False, separators=(',', ':'))
check(all(c in data for c in 'äöüß') and '�' not in data, 'Check German encoding')
(root / 'src/words.json').write_text(data, encoding='utf8')
print('Validated', len(words), 'ranks and', sum(len(w['verbs']) for w in words.values()), 'verb sets')
