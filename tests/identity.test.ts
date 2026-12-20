import test from 'node:test'
import assert from 'node:assert/strict'
import { words, phrases, empty, review, parseBackup, ratings } from '../src/model.ts'
import { decodeSession } from '../src/session.ts'
import { verbCards, audioCards, dictation, listening } from '../src/drills.ts'
import { reviewCard, reviewPools } from '../src/adaptive.ts'
const gehen = words.find((w) => w.de === 'gehen')!
const cards = verbCards(gehen)
const perf = cards.find((c) => c.answer === 'bist gegangen')!
const task = (c: typeof perf) => ({ ...c, mode: c.mode! })
void test('a different person or tense cannot clear an unresolved verb form', () => {
  let p = review(empty, gehen.rank, 0, 100, task(perf))
  for (const answer of ['gehe', 'sind gegangen'])
    p = review(p, gehen.rank, 2, 200, task(cards.find((c) => c.answer === answer)!))
  const saved = parseBackup(JSON.stringify(p))
  assert.equal(saved.entries[gehen.rank].next, 600100)
  assert.equal(
    reviewCard(gehen, saved.entries[gehen.rank], 'Previous mistakes', 0).answer,
    perf.answer,
  )
  const fixed = review(saved, gehen.rank, 2, 300, task(perf))
  assert.equal(reviewPools(fixed, [])['Previous mistakes'].length, 0)
})
void test('preserve both verb variants and more than 32 distinct skills across backup', () => {
  const both = words.find((w) => w.verbs.length > 1)!
  const p = verbCards(both).reduce((p, c) => review(p, both.rank, 0, 100, task(c)), empty)
  assert.equal(parseBackup(JSON.stringify(p)).entries[both.rank].skills?.length, 48)
})
for (const mode of [listening, dictation])
  void test(mode + ' restores formal audio and the original objective', () => {
    const pair = phrases.find((w) => w.german.formal)!
    const [formal] = audioCards(pair, mode, 'Formal')
    const p = review(empty, pair.rank, 0, 100, task(formal))
    const c = reviewCard(pair, p.entries[pair.rank], 'Previous mistakes', 0)
    assert.equal(c.speak, formal.speak)
    assert.equal(c.answer, formal.answer)
    assert.equal(c.mode, mode)
  })
void test('every available rating round trips and an unknown rating is rejected', () => {
  for (const r of [0, 1, 2] as const) {
    const p = review(empty, gehen.rank, r, 100, task(perf))
    assert.deepEqual(parseBackup(JSON.stringify(p)), p)
  }
  assert.throws(() => review(empty, gehen.rank, ratings.length as 0, 100, task(perf)))
})
void test('reject malformed nested cards and invalid retry links before rendering', () => {
  const base = {
    index: 0,
    run: [perf],
    errors: [],
    score: 0,
    undo: null,
    answer: '',
    shown: false,
    quiz: true,
    sentences: false,
    mode: 'Verb forms',
  }
  const raw = { ...base, run: [{ ...perf, w: perf.w.rank }] }
  for (const bad of [
    { accepted: [{}] },
    { choices: [null] },
    { label: 1 },
    { w: 9999 },
    { mode: 'Bogus' },
    { retryOf: 0 },
    { speak: null },
    { cue: 5 },
    { accepted: [] },
  ]) {
    assert.equal(decodeSession(JSON.stringify({ ...raw, run: [{ ...raw.run[0], ...bad }] })), null)
  }
})

void test('a v1 skill without dimensions upgrades on the next matching answer', () => {
  const old = review(empty, gehen.rank, 0, 100, {
    mode: 'Verb forms',
    label: perf.label,
    prompt: perf.prompt,
  })
  const saved = parseBackup(JSON.stringify(old))
  const retry = reviewCard(gehen, saved.entries[gehen.rank], 'Previous mistakes', 0)
  assert.equal(retry.answer, perf.answer)
  const restored = review(saved, gehen.rank, 2, 200, task(retry))
  const skills = restored.entries[gehen.rank].skills
  assert.equal(skills?.length, 1)
  assert.equal(skills?.[0].tense, 'Perfekt')
  assert.equal(skills?.[0].misses, 1)
})
