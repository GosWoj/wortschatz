import { upcoming } from '../src/study/adaptive.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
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
  phrases,
  intervalDays,
  dateKey,
  missedItems,
} from '../src/model.ts'
import { questions, decks, phraseCards } from '../src/study/practice.ts'
import { encodeSession, decodeSession } from '../src/study/session.ts'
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

void test('all three rating intervals match the schedule and count once', () => {
  for (const i of [0, 1, 2] as const) {
    const before = review(empty, 1001, 2, 1700000000000)
    const now = 1700000010000
    const after = review(before, 1001, i, now)
    assert.equal(
      after.entries[1001].next,
      Math.round(now + intervalDays(before.entries[1001], i) * day),
    )
    assert.equal(after.activity[dateKey(now)], 2)
    assert.equal(before.activity[dateKey(now)], 1)
  }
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
void test('targets count retries and respect imports and local midnight', () => {
  const t = +new Date(2026, 11, 18, 23, 59, 59)
  const p = review(review({ ...empty, target: 12 }, 2, 0, t), 2, 2, t + 1)
  assert.equal(p.activity[dateKey(t)], 2)
  const next = review(p, 1001, 1, t + 2000)
  assert.equal(next.activity[dateKey(t + 2000)], 1)
  assert.deepEqual(parseBackup(JSON.stringify(next)), next)
  assert.throws(() => parseBackup(JSON.stringify({ ...next, target: 0 })))
})
void test('resuming a graded card preserves its answer, order, and errors', () => {
  const run = [questions(words[1], decks[0])[0], phraseCards(phrases[0], decks[0], 'Both')[0]]
  const state = {
    run,
    index: 1,
    answer: 'test',
    shown: true,
    quiz: true,
    sentences: false,
    mode: decks[0],
    errors: [1],
  }
  const raw = encodeSession(state)
  assert.deepEqual(decodeSession(raw), state)
  const legacy = { ...state, score: 1, undo: null }
  assert.deepEqual(
    decodeSession(JSON.stringify({ ...legacy, run: run.map((c) => ({ ...c, w: c.w.rank })) })),
    state,
  )
  assert.equal(decodeSession('{'), null)
  assert.equal(decodeSession(encodeSession({ ...state, index: 2 })), null)
})

void test('the seven day forecast includes each local date once across both clock changes', () => {
  const previous = process.env.TZ
  try {
    process.env.TZ = 'Europe/Berlin'
    for (const [month, dayOfMonth] of [
      [2, 28],
      [9, 24],
    ]) {
      const start = new Date(2026, month, dayOfMonth, 12)
      const tomorrow = new Date(2026, month, dayOfMonth + 1, 0, 15)
      const p = review(empty, 1, 2, start.getTime())
      p.entries[1].next = tomorrow.getTime()
      const forecast = upcoming(p, start.getTime())
      assert.equal(forecast[0].count, 1)
      assert.equal(new Set(forecast.map((f) => dateKey(f.time))).size, 7)
      assert.equal(dateKey(forecast[0].time), dateKey(tomorrow.getTime()))
    }
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})
