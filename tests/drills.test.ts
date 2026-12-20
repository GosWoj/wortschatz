import test from 'node:test'
import assert from 'node:assert/strict'
import { words, phrases, empty, review } from '../src/model.ts'
import { recommended, reviewCard, withRetry, results, reviewPools } from '../src/study/adaptive.ts'
import {
  audioCards,
  sentenceCards,
  verbCards,
  listening,
  dictation,
  conjugations,
  hint,
} from '../src/study/drills.ts'
const gehen = words.find((w) => w.de === 'gehen')!
const fall = words.find((w) => w.de === 'der Fall')!

void test('each sentence gap has a translation and restores the original workbook sentence', () => {
  const cards = words.flatMap(sentenceCards)
  assert.equal(cards.length, 237)
  for (const c of cards) {
    assert.ok(c.cue)
    assert.match(c.prompt, /___/)
    assert.equal(c.prompt.replace('___', c.answer), c.speak)
  }
})
void test('listening hides the German text, respects formality and changes the expected language for transcription', () => {
  const pair = phrases.find((p) => p.german.formal)!
  const [front] = audioCards(pair, listening, 'Formal')
  const [write] = audioCards(pair, dictation, 'Formal')
  assert.equal(front.prompt, '')
  assert.equal(front.answer, pair.en)
  assert.equal(front.speak, pair.german.formal)
  assert.equal(write.answer, front.speak)
  assert.equal(write.explain, pair.en)
})
void test('review recommends a due mistake once and offers early mistakes', () => {
  const p = review(review(empty, gehen.rank, 0), fall.rank, 0)
  const pools = reviewPools(p, [gehen])
  assert.deepEqual(recommended([gehen], pools['Previous mistakes']), [gehen, fall])
  assert.deepEqual(pools[conjugations], [gehen])
  assert.equal(pools[dictation].length, 2)
})
void test('verb forms rotate across four tenses and progress from choices to recall', () => {
  const cards = verbCards(gehen)
  assert.equal(cards.length, 24)
  assert.equal(new Set(cards.map((c) => c.label)).size, 4)
  const card = reviewCard(gehen, undefined, conjugations, 0)
  assert.ok(card.choices.includes(card.answer))
  const p = review(empty, gehen.rank, 2, Date.now(), {
    mode: conjugations,
    prompt: card.prompt,
    label: card.label,
  })
  assert.deepEqual(reviewCard(gehen, p.entries[gehen.rank], conjugations, 0).choices, [])
  const retry = withRetry([card], 0, true)
  assert.notEqual(retry[1].answer, card.answer)
  assert.equal(retry[1].label, card.label)
  assert.equal(results(retry, [0], []).finalAccuracy, 100)
  assert.equal(results(retry, [0, 1], []).finalAccuracy, 0)
})
void test('progressive hints add information without giving away the complete German answer', () => {
  const [c] = audioCards(fall, dictation)
  assert.equal(hint(c, 1), 'Starts with “d…”')
  assert.equal(hint(c, 2), 'd·· F···')
  assert.equal(hint(c, 3), 'de· Fa··')
})
