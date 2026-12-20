import test from 'node:test'
import assert from 'node:assert/strict'
import {
  mixedDeck,
  results,
  reviewCard,
  reviewPools,
  withRetry,
  upcoming,
} from '../src/adaptive.ts'
import { day, empty, words, phrases, parseBackup, review, undoReview } from '../src/model.ts'
import { conversions, decks, phraseCards, questions, quizzes, singular } from '../src/practice.ts'
import { decodeSession, encodeSession } from '../src/session.ts'
import examples from '../src/exampleTranslations.json' with { type: 'json' }

const fall = words.find((w) => w.de === 'der Fall')!
const now = new Date(2026, 1, 1, 10).getTime()

void test('mixed directions alternate for every collection and retain the formal form', () => {
  const pair = phrases.find((w) => w.german.formal)!
  const cards = mixedDeck([fall, pair, words[1], phrases[1]], 'Formal')
  assert.equal(new Set(cards.map((c) => c.mode)).size, 2)
  assert.equal(cards[1].speak, pair.german.formal)
  assert.notEqual(cards[0].mode, cards[1].mode)
  assert.equal(cards[0].mode, cards[2].mode)
})
void test('adaptive selection targets each failed skill even after an unrelated success and export', () => {
  for (const mode of [
    decks[0],
    decks[1],
    decks[2],
    decks[3],
    singular,
    decks[4],
    decks[5],
    decks[6],
    quizzes[2],
    ...conversions,
  ]) {
    const c = conversions.includes(mode)
      ? phraseCards(phrases[0], mode, 'Both')[0]
      : words.flatMap((w) => questions(w, mode))[0]
    const p = review(empty, c.w.rank, 0, now, { mode, prompt: c.prompt })
    const q = review(p, c.w.rank, 2, now + 1, {
      mode: mode === decks[0] ? decks[1] : decks[0],
      prompt: 'other',
    })
    const saved = parseBackup(JSON.stringify(q))
    const e = saved.entries[c.w.rank]
    assert.equal(e.next, now + 600000)
    const card = reviewCard(c.w, e, 'Due now', 0)
    assert.equal(card.mode, mode)
    assert.equal(card.prompt, c.prompt)
    assert.equal(card.answer, c.answer)
    assert.deepEqual(undoReview(saved, c.w.rank, p.entries[c.w.rank], now + 1), p)
  }
})
void test('review groups overlap, exclude unstudied entries, and forecast counts upcoming items', () => {
  const p = review(
    review(empty, fall.rank, 1, now, { mode: singular, prompt: 'die Fälle' }),
    phrases[0].rank,
    2,
    now,
  )
  const pools = reviewPools(p, [])
  assert.deepEqual(pools.Grammar, [fall])
  assert.deepEqual(pools['Difficult words'], [fall])
  assert.deepEqual(pools['Everyday phrases'], [phrases[0]])
  assert.equal(upcoming(p, now)[0].count, 1)
  assert.equal(upcoming(p, now + day).length, 7)
  assert.deepEqual(pools['Previous mistakes'], [])
})
void test('spaced repeats follow three other cards, review repeats wait until the end and stay finite', () => {
  const cards = mixedDeck(words.slice(0, 6), 'Both')
  const spaced = withRetry(cards, 0, false)
  assert.equal(spaced[4].retryOf, 0)
  assert.equal(spaced[4].w, cards[0].w)
  assert.equal(withRetry(spaced, 4, false), spaced)
  assert.equal(withRetry(cards, 0, true)[6].retryOf, 0)
  const stats = results(spaced, [0], [])
  assert.equal(stats.correct, 5)
  assert.equal(stats.accuracy, 83)
  assert.deepEqual(stats.recovered, [0])
  assert.deepEqual(results(spaced, [0, 4], []).pending, [0])
})
void test('maximum review and repeat queue survives session storage with no third round', () => {
  let run = mixedDeck(words.slice(0, 50), 'Both')
  for (let i = 0; i < 50; i++) run = withRetry(run, i, true)
  const state = {
    run,
    index: 50,
    errors: [],
    hard: [],
    score: 0,
    shown: false,
    answer: '',
    undo: null,
    quiz: true,
    sentences: false,
    mode: 'Due now',
  }
  assert.equal(decodeSession(encodeSession(state))?.run.length, 100)
  assert.equal(decodeSession(encodeSession({ ...state, run: [...run, run[0]] })), null)
})
void test('example translations are paired with actual workbook sentences', () => {
  const lines = words.flatMap((w) => w.verbs.map((v) => v.lines[1]))
  assert.deepEqual(Object.keys(examples).sort(), lines.sort())
  assert.ok(Object.values(examples).every((s) => s.trim().length))
})

void test('review recalls the failed register when both German versions share the same English prompt', () => {
  const phrase = phrases.find((w) => w.german.formal)!
  const mode = decks[1]
  const [informal, formal] = phraseCards(phrase, mode, 'Both')
  assert.equal(informal.prompt, formal.prompt)
  const p = review(empty, phrase.rank, 0, now, { mode, label: formal.label, prompt: formal.prompt })
  const saved = parseBackup(JSON.stringify(p))
  assert.equal(
    reviewCard(phrase, saved.entries[phrase.rank], 'Previous mistakes', 0).answer,
    formal.answer,
  )
})
