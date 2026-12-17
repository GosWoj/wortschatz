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

test('all rank relationships and distinct verb variants', () => {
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
test('conjugations, gender, plurals, multiple classes and combined filters', () => {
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
test('all practice modes use backed answers and distinct choices', () => {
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
test('intervals increase with success, then reset after a lapse', () => {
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
  assert.ok(review(empty, 2, 1, now).entries[2].next < review(empty, 2, 3, now).entries[2].next)
})
test('storage round trip with favorites and activity, reject malformed backups', () => {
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
