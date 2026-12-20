import test from 'node:test'
import assert from 'node:assert/strict'
import { words, phrases, empty, review, parseBackup, ratings } from '../src/model.ts'
import { decodeSession } from '../src/study/session.ts'
import { verbCards, audioCards, dictation, listening } from '../src/study/drills.ts'
import { reviewCard, reviewPools } from '../src/study/adaptive.ts'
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

void test('all forms of gehen have independent prompts, audio and answers', () => {
  const subjects = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie']
  const matrix = {
    Präsens: ['gehe', 'gehst', 'geht', 'gehen', 'geht', 'gehen'],
    Perfekt: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'].map((aux) => aux + ' gegangen'),
    Präteritum: ['ging', 'gingst', 'ging', 'gingen', 'gingt', 'gingen'],
    'Futur I': ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'].map(
      (aux) => aux + ' gehen',
    ),
  }
  assert.equal(cards.length, 24)
  for (const [tense, answers] of Object.entries(matrix))
    answers.forEach((answer, i) => {
      const card = cards.find((c) => c.tense === tense && c.person === subjects[i])
      assert.equal(card?.answer, answer)
      assert.equal(card.speak, subjects[i].split('/')[0] + ' ' + answer)
      assert.equal(card.prompt, subjects[i] + ' ___')
      assert.ok(card.choices.includes(answer))
    })
})
void test('stored exercise IDs survive a display label change', () => {
  const p = review(empty, gehen.rank, 0, 100, task(perf))
  const raw = JSON.stringify(p).replace('"Verb forms"', '"Previously labelled"')
  const saved = parseBackup(raw)
  assert.equal(
    reviewCard(gehen, saved.entries[gehen.rank], 'Previous mistakes', 0).answer,
    perf.answer,
  )
})
void test('reject duplicate error indices and retries referencing a different word', () => {
  const original = { ...perf, w: gehen.rank }
  const second = { ...original, retryOf: 0 }
  const valid = {
    index: 1,
    run: [original, second],
    errors: [0],
    answer: '',
    shown: false,
    quiz: true,
    sentences: false,
    mode: 'Verb forms',
  }
  assert.ok(decodeSession(JSON.stringify(valid)))
  for (const change of [
    { errors: [0, 0] },
    { errors: [1] },
    { hard: [0] },
    { run: [original, { ...second, w: 1 }] },
    { run: [original, second, second] },
  ])
    assert.equal(decodeSession(JSON.stringify({ ...valid, ...change })), null)
})
