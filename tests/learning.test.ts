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
  load,
  save,
  parseBackup,
  day,
  mark,
} from '../src/model.ts'
import { questions, quizzes, decks, accepts } from '../src/practice.ts'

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
void test('intervals increase with success, then reset after a lapse', () => {
  const now = 1700000000000
  let p = empty
  for (let i = 0; i < 6; i++) p = review(p, 2, 2, now + i * day)
  assert.equal(p.entries[2].status, 'Mastered')
  assert.equal(p.entries[2].interval, 32)
  const e = review(p, 2, 0, now + 40 * day).entries[2]
  assert.equal(e.next, e.last + 600000)
  assert.equal(e.status, 'Learning')
  assert.deepEqual([e.reviews, e.correct, e.incorrect], [7, 6, 1])
  assert.equal(mark(e, 'Not learned').next, 0)
  assert.equal(mark(blank, 'Learning', now).next, now)
  assert.ok(review(empty, 2, 1, now).entries[2].next < review(empty, 2, 2, now).entries[2].next)
})
void test('storage round trip with favorites and activity, reject malformed backups', () => {
  const cache = new Map<string, string>()
  const store = {
    setItem: (k: string, v: string) => cache.set(k, v),
    getItem: (k: string) => cache.get(k) ?? null,
  }
  assert.deepEqual(load(store), empty)
  const p = review(empty, 1, 2)
  p.entries[1].favorite = true
  save(store, p)
  assert.deepEqual(load(store), p)
  assert.equal(
    filterWords({ ...initial, favorite: true, status: 'Learning' }, load(store)).length,
    1,
  )
  assert.throws(() => parseBackup('{}'))
  p.entries[1].incorrect = -1
  assert.throws(() => parseBackup(JSON.stringify(p)))
})

import {
  phrases,
  phraseInitial,
  filterPhrases,
  variants,
  catalogue,
  byId,
  intervalDays,
  undoReview,
  dateKey,
} from '../src/model.ts'
import { phraseCards, conversions, matchesExample } from '../src/practice.ts'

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
void test('preview agrees with schedule and undo restores only the rated entry and activity', () => {
  for (const i of [0, 1, 2] as const) {
    const before = review(empty, 1001, 2, 1700000000000)
    const now = 1700000010000
    const after = review(before, 1001, i, now)
    assert.equal(
      after.entries[1001].next,
      Math.round(now + intervalDays(before.entries[1001], i) * day),
    )
    assert.deepEqual(undoReview(after, 1001, before.entries[1001], now), before)
    const other = review(after, 1, 1, now + 1)
    const restored = undoReview(other, 1001, before.entries[1001], now)
    assert.equal(restored.activity[dateKey(now)], 2)
    assert.equal(restored.entries[1], other.entries[1])
    assert.equal(undoReview(other, 1001, undefined, now - 1), other)
  }
})

import { toggleStatus, missedItems } from '../src/model.ts'
import { encodeSession, decodeSession } from '../src/session.ts'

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
void test('3 out of 5 shows two misses immediately and schedules both ten minutes later', () => {
  const t = Date.now()
  let p = empty
  for (const id of [1, 2, 3, 4, 1001]) p = review(p, id, id <= 3 ? 2 : 0, t)
  assert.deepEqual(
    missedItems(p, true).map((x) => x.rank),
    [4, 1001],
  )
  assert.equal(Object.values(p.entries).filter((e) => e.next <= t).length, 0)
  assert.equal(Object.values(p.entries).filter((e) => e.next <= t + 600000).length, 2)
  p = review(p, 1001, 0, t + 1000)
  assert.equal(missedItems(p)[0].rank, 1001)
  p = review(p, 1001, 2, t + 2000)
  assert.deepEqual(
    missedItems(p, true).map((x) => x.rank),
    [4],
  )
})
void test('targets count retries and respect undo, imports and local midnight', () => {
  const t = +new Date(2026, 11, 18, 23, 59, 59)
  const p = review(review({ ...empty, target: 12 }, 2, 0, t), 2, 2, t + 1)
  assert.equal(p.activity[dateKey(t)], 2)
  const next = review(p, 1001, 1, t + 2000)
  assert.equal(next.activity[dateKey(t + 2000)], 1)
  assert.deepEqual(undoReview(next, 1001, undefined, t + 2000), p)
  assert.deepEqual(parseBackup(JSON.stringify(next)), next)
  assert.throws(() => parseBackup(JSON.stringify({ ...next, target: 0 })))
})
void test('resuming a graded card preserves its answer, order, errors and score', () => {
  const run = [questions(words[1], decks[0])[0], phraseCards(phrases[0], decks[0], 'Both')[0]]
  const state = {
    run,
    index: 1,
    answer: 'test',
    shown: true,
    score: 1,
    undo: null,
    quiz: true,
    sentences: false,
    mode: decks[0],
    errors: [1],
  }
  const raw = encodeSession(state)
  assert.deepEqual(decodeSession(raw), state)
  assert.equal(decodeSession('{'), null)
  assert.equal(decodeSession(encodeSession({ ...state, index: 2 })), null)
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
