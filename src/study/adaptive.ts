import { exercise } from './modes.ts'
import { sameSkill } from '../progress/identity.ts'
import {
  audioCards,
  hint,
  verbCards,
  sentenceCards,
  dictation,
  listening,
  gaps,
  conjugations,
} from './drills.ts'
import {
  catalogue,
  day,
  dateKey,
  missedItems,
  type Entry,
  type Item,
  type Progress,
} from '../model.ts'
import {
  conversions,
  phraseCards,
  questions,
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
  conjugations,
  dictation,
] as const
export type Focus = (typeof focuses)[number]
const grammarModes = [
  exercise.articles,
  exercise.plurals,
  singular,
  exercise.present,
  exercise.tenses,
  exercise.comparisons,
  exercise.cases,
]

export function cardsFor(w: Item, mode: string, register = 'Both') {
  if (mode === listening || mode === dictation) return audioCards(w, mode, register)
  if (mode === gaps) return 'german' in w ? [] : sentenceCards(w)
  if (mode === conjugations) return 'german' in w ? [] : verbCards(w)
  return 'german' in w ? phraseCards(w, mode, register) : questions(w, mode)
}

export function mixedDeck(items: Item[], register: string) {
  const first = Math.random() < 0.5 ? 0 : 1
  return items.map((w, i) => shuffle(cardsFor(w, translations[(first + i) % 2], register))[0])
}

function grammarFor(w: Item) {
  if ('german' in w) return []
  return [...grammarModes.flatMap((mode) => questions(w, mode)), ...verbCards(w)]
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
    Grammar: active.filter(
      (w) =>
        !('german' in w) &&
        (w.verbs.length > 0 || grammarModes.some((m) => questions(w, m).length)),
    ),
    [conjugations]: active.filter((w) => !('german' in w) && w.verbs.length > 0),
    [dictation]: active,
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
  if (focus === dictation) {
    const audio = audioCards(w, dictation)
    const missed = entry?.skills?.find((s) => s.mode === dictation && s.rating === 0)
    return (
      audio.find((c) => missed && sameSkill({ ...c, mode: dictation }, missed)) ?? shuffle(audio)[0]
    )
  }
  const grammar = focus === conjugations ? cardsFor(w, conjugations) : grammarFor(w)
  const candidates =
    focus === 'Grammar' || focus === conjugations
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
    const special =
      [dictation, listening, gaps].some((mode) => mode === s.mode) &&
      focus !== 'Grammar' &&
      focus !== conjugations
    const same = special ? cardsFor(w, s.mode) : candidates.filter((c) => c.mode === s.mode)
    const card = same.find((c) => sameSkill({ ...c, mode: s.mode }, s)) ?? same[0]
    if (card) return card
  }
  // No history for this skill yet. Rotate through eligible tasks as the item matures.
  const kinds = [...new Set(candidates.map((c) => c.mode))]
  const kind = kinds[((entry?.reviews ?? 0) + position) % kinds.length]
  const chosen = shuffle(candidates.filter((c) => c.mode === kind))[0]
  const known = entry?.skills?.some((s) => s.mode === kind && s.rating === 2)
  return known && chosen.choices.length ? { ...chosen, choices: [] } : chosen
}

export function recommended(due: Item[], mistakes: Item[]) {
  return [...new Set([...due, ...mistakes])]
}

function related(card: Card): Card {
  if (card.mode === exercise.articles && card.solution) {
    return {
      ...card,
      label: 'Give the noun with its article',
      prompt: card.w.en,
      answer: card.solution,
      accepted: [card.solution],
      choices: [],
    }
  }
  if (card.mode === conjugations || card.mode === exercise.present) {
    const others = cardsFor(card.w, card.mode).filter(
      (c) => c.label === card.label && c.answer !== card.answer,
    )
    if (others.length) return shuffle(others)[0]
  }
  if (card.mode === exercise.toEnglish)
    return {
      ...card,
      label: 'Recall the English meaning',
      cue: 'Starts with ' + card.answer[0] + '…',
    }
  if (card.mode === exercise.toGerman)
    return {
      ...card,
      label: card.label + ' · Complete the German word or phrase',
      cue: hint(card, 2),
    }
  if (card.mode === singular)
    return { ...card, prompt: card.w.en, label: 'Give the singular with its article' }
  return card
}

export function withRetry(cards: Card[], index: number, daily: boolean) {
  const card = cards[index]
  if (card.retryOf !== undefined || cards.some((c) => c.retryOf === index)) return cards
  const next = cards.slice()
  const position = daily ? next.length : Math.min(index + 4, next.length)
  const repeat = daily ? related(card) : card
  next.splice(position, 0, { ...repeat, choices: shuffle(repeat.choices), retryOf: index })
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
    finalAccuracy: Math.round(
      (100 *
        original.filter((i) => {
          const repeat = cards.findIndex((c) => c.retryOf === i)
          return !errors.includes(repeat < 0 ? i : repeat)
        }).length) /
        original.length,
    ),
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
