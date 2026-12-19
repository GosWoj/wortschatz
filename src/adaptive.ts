import {
  catalogue,
  day,
  dateKey,
  missedItems,
  type Entry,
  type Item,
  type Progress,
} from './model.ts'
import {
  conversions,
  decks,
  phraseCards,
  questions,
  quizzes,
  shuffle,
  singular,
  translations,
  type Card,
} from './practice.ts'

export const focuses = [
  'Due now',
  'Previous mistakes',
  'Difficult words',
  'Grammar',
  'Everyday phrases',
] as const
export type Focus = (typeof focuses)[number]
const grammarModes = [decks[2], decks[3], singular, decks[4], quizzes[2], decks[5], decks[6]]

export function cardsFor(w: Item, mode: string, register = 'Both') {
  return 'german' in w ? phraseCards(w, mode, register) : questions(w, mode)
}

export function mixedDeck(items: Item[], register: string) {
  const first = Math.random() < 0.5 ? 0 : 1
  return items.map((w, i) => shuffle(cardsFor(w, translations[(first + i) % 2], register))[0])
}

function grammarFor(w: Item) {
  if ('german' in w) return []
  return grammarModes.flatMap((mode) => questions(w, mode))
}

export function reviewPools(p: Progress, due: Item[]) {
  const studied = catalogue.filter(
    (w) => p.entries[w.rank]?.status && p.entries[w.rank].status !== 'Not learned',
  )
  const active = [...new Set([...due, ...studied])]
  const previous = missedItems(p, true)
  const pools: Record<Focus, Item[]> = {
    'Due now': due,
    'Previous mistakes': [
      ...new Set([
        ...previous,
        ...active.filter((w) => p.entries[w.rank]?.skills?.some((s) => s.rating === 0)),
      ]),
    ],
    'Difficult words': active.filter((w) => {
      const e = p.entries[w.rank]
      return !('german' in w) && (e?.incorrect >= 2 || e?.skills?.some((s) => s.rating < 2))
    }),
    Grammar: active.filter((w) => grammarFor(w).length > 0),
    'Everyday phrases': active.filter((w) => 'german' in w),
  }
  return pools
}

export function reviewCard(
  w: Item,
  entry: Entry | undefined,
  focus: Focus,
  position: number,
): Card {
  const grammar = grammarFor(w)
  const candidates =
    focus === 'Grammar'
      ? grammar
      : [
          ...translations.flatMap((mode) => cardsFor(w, mode)),
          ...grammar,
          ...('german' in w ? conversions.flatMap((mode) => phraseCards(w, mode, 'Both')) : []),
        ]
  const weak =
    entry?.skills
      ?.filter((s) => s.rating < 2)
      .sort((a, b) => a.rating - b.rating || b.misses - a.misses || a.last - b.last) ?? []
  for (const s of weak) {
    const same = candidates.filter((c) => c.mode === s.mode)
    const card =
      same.find((c) => c.prompt === s.prompt && (!s.label || c.label === s.label)) ?? same[0]
    if (card) return card
  }
  // No history for this skill yet. Rotate through eligible tasks as the item matures.
  const kinds = [...new Set(candidates.map((c) => c.mode))]
  const kind = kinds[((entry?.reviews ?? 0) + position) % kinds.length]
  return shuffle(candidates.filter((c) => c.mode === kind))[0]
}

export function withRetry(cards: Card[], index: number, daily: boolean) {
  const card = cards[index]
  if (card.retryOf !== undefined || cards.some((c) => c.retryOf === index)) return cards
  const next = cards.slice()
  const position = daily ? next.length : Math.min(index + 4, next.length)
  next.splice(position, 0, { ...card, choices: shuffle(card.choices), retryOf: index })
  return next
}

export function results(cards: Card[], errors: number[], hard: number[]) {
  const original = cards.map((c, i) => (c.retryOf === undefined ? i : -1)).filter((i) => i >= 0)
  const difficult = original.filter((i) => errors.includes(i) || hard.includes(i))
  const recovered = difficult.filter((i) =>
    cards.some((c, j) => c.retryOf === i && !errors.includes(j) && !hard.includes(j)),
  )
  const pending = difficult.filter((i) => !recovered.includes(i))
  const correct = original.filter((i) => !errors.includes(i)).length
  return {
    total: original.length,
    correct,
    difficult,
    recovered,
    pending,
    accuracy: Math.round((100 * correct) / original.length),
  }
}

export function upcoming(p: Progress, now = Date.now()) {
  const start = new Date(now)
  start.setHours(12, 0, 0, 0)
  const counts = new Map<string, number>()
  for (const e of Object.values(p.entries)) {
    if (e.next <= now) continue
    const key = dateKey(e.next)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return Array.from({ length: 7 }, (_, i) => {
    const time = start.getTime() + day * (i + 1)
    return { time, count: counts.get(dateKey(time)) ?? 0 }
  })
}
