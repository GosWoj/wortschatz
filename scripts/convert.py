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


# The workbook uses matching singular subjects across each set of three
# examples. Extract the inflected past form, including irregular stems,
# rather than guessing it from the infinitive.
modal_participles = {
    'können': 'gekonnt', 'müssen': 'gemusst', 'sollen': 'gesollt',
    'wollen': 'gewollt', 'dürfen': 'gedurft',
}


def tense_data(verb, forms, lines):
    perfect, past, future = lines
    match = re.fullmatch(r'(.+?) (habe|bin|hat|ist) (.+)\.', perfect)
    check(match, f'Check Perfekt for {verb}')
    subject, finite, complement = match.groups()
    person = 0 if subject == 'Ich' else 2
    prefix = subject + ' '
    check(past.startswith(prefix) and future.startswith(prefix + ('werde ' if person == 0 else 'wird ')),
          f'Check subjects for {verb}')
    stem, _, rest = past[len(prefix):].removesuffix('.').partition(' ')
    present = prefix + forms[person].split()[0] + (' ' + rest if rest else '') + '.'
    reflexive = verb.startswith('sich ')
    particle = '' if reflexive else forms[0].partition(' ')[2]
    check(not particle or rest.endswith(' ' + particle), f'Check separable prefix for {verb}')
    auxiliary = 'sein' if finite in ('bin', 'ist') else 'haben'
    # With a dependent infinitive the example uses the Ersatzinfinitiv.
    # The standalone table needs the ordinary participle instead.
    participle = modal_participles.get(verb, complement.split()[-1])
    if stem.endswith('e'):
        endings = ['', 'st', '', 'n', 't', 'n']
    else:
        du = 'est' if stem.endswith(('d', 't', 's', 'ß')) else 'st'
        ihr = 'et' if stem.endswith(('d', 't')) else 't'
        endings = ['', du, '', 'en', ihr, 'en']
    past_forms = [(stem + ending + ' ' + form.partition(' ')[2]).strip()
                  for ending, form in zip(endings, forms)]
    return dict(presentExample=present, auxiliary=auxiliary, participle=participle,
                pastForms=past_forms)


def convert():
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
        lines = examples.pop((rank, verb))
        word['verbs'].append(dict(verb=verb, en=en, forms=forms, kind=kind, pattern=pattern,
                                  lines=lines, **tense_data(verb, forms, lines)))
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


if __name__ == '__main__':
    convert()
