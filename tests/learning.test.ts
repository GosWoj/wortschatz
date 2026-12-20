import test from 'node:test'
import assert from 'node:assert/strict'
import {
  type Filters,
  words,
  initial,
  empty,
  blank,
  filterWords,
  review,
  parseBackup,
  mark,
  phrases,
  phraseInitial,
  filterPhrases,
  variants,
  catalogue,
  byId,
  toggleStatus,
} from '../src/model.ts'
import {
  questions,
  quizzes,
  decks,
  accepts,
  phraseCards,
  conversions,
  matchesExample,
} from '../src/study/practice.ts'
void test('all rank relationships and distinct verb variants', () => {
  assert.deepEqual(
    words.map((w) => w.rank),
    Array.from({ length: 1000 }, (_, i) => i + 1),
  )
  for (const w of words) {
    assert.equal(w.kind.includes('Verb'), !!w.verbs.length)
    assert.equal(w.kind.includes('Adjective'), !!w.comparison)
    if (w.kind.includes('Noun')) assert.ok(w.article && w.plural)
    for (const v of w.verbs) {
      assert.equal(v.forms.length, 6)
      assert.equal(v.lines.length, 3)
      assert.ok([...v.lines, ...v.forms].every(Boolean))
    }
  }
  assert.deepEqual(
    words[491].verbs.map((v) => v.forms[0]),
    ['nutze', 'nütze'],
  )
  assert.match(words[491].verbs[1].lines[0], /genützt/)
})
void test('conjugations, gender, plurals, multiple classes and combined filters', () => {
  const find = (f: Partial<Filters>) => filterWords({ ...initial, ...f }, empty)
  assert.equal(find({ query: 'sprichst' })[0].de, 'sprechen')
  assert.equal(find({ query: 'Bänke' })[0].de, 'die Bank')
  assert.equal(find({ gender: 'Plural only' }).length, 3)
  assert.ok(!find({ gender: 'Feminine' }).some((w) => w.article.includes('plural')))
  assert.ok(find({ kind: 'Noun', level: 'A1', gender: 'Neuter' }).some((w) => w.rank === 74))
  assert.equal(
    find({ type: 'Regular' }).some((w) => w.de === 'sein'),
    false,
  )
  assert.ok(
    find({ kind: 'Verb', topic: 'Work & business', level: 'A2' }).some((w) => w.rank === 492),
  )
})
void test('all practice modes use backed answers and distinct choices', () => {
  for (const mode of new Set([...decks, ...quizzes])) {
    const cards = words.flatMap((w) => questions(w, mode))
    assert.ok(cards.length)
    for (const c of cards) {
      assert.ok(c.prompt && c.answer && c.accepted.length)
      if (c.choices.length) {
        assert.ok(c.choices.length >= 2)
        assert.equal(c.choices.filter((x) => accepts(c, x)).length, 1)
      }
    }
  }
  const bank = questions(words[357], decks[3])[0]
  assert.ok(accepts(bank, 'die Bänke') && accepts(bank, 'Banken'))
  assert.ok(!accepts(bank, 'Banks'))
  assert.equal(questions(words[174], quizzes[0]).length, 0)
  assert.ok(
    questions(words[418], quizzes[3]).some(
      (q) => q.answer === 'für' && q.prompt.includes('___ das Thema'),
    ),
  )
})
void test('phrase IDs, form pairs and related links stay independent of frequency ranks', () => {
  assert.equal(phrases.length, 150)
  assert.equal(byId.size, 1150)
  assert.equal(catalogue.length, 1150)
  assert.equal(new Set(phrases.map((w) => w.topic)).size, 10)
  for (const w of phrases) {
    assert.ok(w.rank > 1000 && w.rank <= 1150)
    assert.ok(w.related.length && w.related.every((n) => words[n - 1]?.rank === n))
    assert.equal(variants(w, 'Both').length, w.german.shared ? 1 : 2)
    for (const register of ['Informal', 'Formal']) {
      const variant = variants(w, register)
      assert.equal(variant.length, 1)
      for (const mode of decks.slice(0, 2))
        assert.equal(phraseCards(w, mode, register)[0].speak, variant[0].text)
    }
  }
})
void test('everyday phrases are searchable and keep their own progress across backups', () => {
  const search = (query: string) => filterPhrases({ ...phraseInitial, query }, empty)
  assert.equal(new Set(phrases.map((w) => w.en)).size, phrases.length)
  assert.equal(search('Sounds good')[0].de, 'Klingt gut!')
  assert.equal(search('Not yet')[0].de, 'Noch nicht.')
  assert.equal(search("Let's do it")[0].de, 'Machen wir’s!')
  assert.equal(search('I will do it')[0].de, 'Ich mache das.')
  const order = search('I would like to order')[0]
  assert.equal(order.de, 'Ich würde gern eine Pizza ohne Zwiebeln bestellen.')
  assert.ok(order.note?.includes('ohne … bestellen'))
  const help = search('Can I help you?')[0]
  assert.equal(search('Kann ich Ihnen helfen?')[0].rank, help.rank)
  assert.equal(phraseCards(help, conversions[0], 'Both')[0].prompt, 'Kann ich dir helfen?')
  const original = search('Take care!')[0]
  assert.equal(original.rank, 1010)
  const progress = review(review(empty, original.rank, 0), help.rank, 2)
  const saved = parseBackup(JSON.stringify(progress))
  assert.equal(saved.entries[1010].incorrect, 1)
  assert.equal(saved.entries[help.rank].correct, 1)
})

void test('paired rewrites run in both directions and exclude shared wording', () => {
  for (const mode of conversions) {
    const cards = phrases.flatMap((w) => phraseCards(w, mode, 'Both'))
    assert.equal(cards.length, 60)
    for (const c of cards) {
      assert.notEqual(c.prompt, c.answer)
      assert.ok(matchesExample(c.answer.toLowerCase(), c.answer))
      assert.ok(!matchesExample(c.prompt, c.answer))
    }
  }
})
void test('filter on both languages, situation, register, favorites and learning status', () => {
  const find = (query: string) => filterPhrases({ ...phraseInitial, query }, empty)
  assert.equal(find("I don't care")[0].de, 'Das ist mir egal.')
  const item = find('Passen Sie auf sich auf')[0]
  assert.equal(item.en, 'Take care!')
  const p = review(empty, item.rank, 2)
  p.entries[item.rank].favorite = true
  const saved = parseBackup(JSON.stringify(p))
  assert.deepEqual(
    filterPhrases(
      {
        ...phraseInitial,
        kind: 'Paired forms',
        favorite: true,
        status: 'Learning',
        topic: item.topic,
      },
      saved,
    ),
    [item],
  )
  assert.equal(filterPhrases({ ...phraseInitial, kind: 'Shared wording' }, saved).length, 90)
})
void test('filter away both studied statuses across words and phrases', () => {
  const status = toggleStatus(toggleStatus('', 'Mastered'), 'Learning')
  assert.equal(status, 'Not learned')
  const p = review(review(empty, 1, 2), 1001, 2)
  p.entries[2] = mark(blank, 'Mastered')
  p.entries[1002] = mark(blank, 'Mastered')
  assert.equal(filterWords({ ...initial, status }, p).length, 998)
  assert.equal(filterPhrases({ ...phraseInitial, status }, p).length, 148)
  assert.equal(filterWords(initial, p).length, 1000)
})
void test('article feedback reads the complete noun and reverse drills require its article', () => {
  const fall = words.find((w) => w.de === 'der Fall')!
  const article = questions(fall, quizzes[0])[0]
  assert.ok(accepts(article, 'der'))
  assert.equal(article.solution, 'der Fall')
  assert.equal(article.speak, article.solution)
  assert.ok(!article.explain.includes('der Fall'))
  const reverse = questions(fall, 'Plural → Singular')[0]
  assert.match(reverse.prompt, /^die Fälle · /)
  assert.ok(accepts(reverse, 'der Fall'))
  assert.ok(!accepts(reverse, 'Fall') && !accepts(reverse, 'das Fall'))
  assert.ok(questions(fall, quizzes[0]).some((c) => c.prompt === reverse.prompt))
  assert.equal(questions(fall, 'Singular → Plural')[0].solution, 'die Fälle')
})

void test('typed translations support either direction, individual meanings and phrase punctuation', () => {
  const fall = words.find((w) => w.de === 'der Fall')!
  for (const mode of decks.slice(0, 2)) {
    assert.ok(quizzes.includes(mode))
    const [card] = phraseCards(phrases[0], mode, 'Both')
    assert.ok(accepts(card, card.answer.replace(/[.!?]/g, '')))
    assert.equal(card.prompt, mode === decks[0] ? phrases[0].de : phrases[0].en)
  }
  assert.ok(accepts(questions(fall, decks[0])[0], 'instance'))
  assert.ok(accepts(questions(fall, decks[1])[0], 'der Fall'))
})
void test('verb cues include the gloss and completed sentences retain grammar notes', () => {
  const verb = words.find((w) => w.de === 'greifen')!
  for (const mode of ['Verb conjugations', 'Tenses']) {
    const cards = questions(verb, mode)
    assert.ok(cards.length)
    for (const c of cards) {
      assert.match(c.label, /greifen – to grab/)
      if (c.prompt.includes('___')) {
        assert.equal(c.solution, c.prompt.replace('___', c.answer))
        assert.equal(c.explain, verb.verbs[0].pattern)
      }
    }
  }
})
