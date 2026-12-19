import { byId, type Entry } from './model.ts'
import type { Card } from './practice.ts'

export type Undo = { id: number; previous?: Entry; when: number }
export type Session = {
  run: Card[]
  index: number
  answer: string
  shown: boolean
  score: number
  undo: Undo | null
  quiz: boolean
  sentences: boolean
  mode: string
  hard?: number[]
  errors: number[]
}
export function encodeSession(session: Session) {
  return JSON.stringify({ ...session, run: session.run.map((c) => ({ ...c, w: c.w.rank })) })
}
export function decodeSession(raw: string | null): Session | null {
  if (!raw) return null
  try {
    const s = JSON.parse(raw)
    if (
      !Array.isArray(s.run) ||
      s.run.length > 100 ||
      !Number.isInteger(s.index) ||
      s.index < 0 ||
      s.index >= s.run.length ||
      (s.hard !== undefined &&
        (!Array.isArray(s.hard) ||
          s.hard.some((i: number) => !Number.isInteger(i) || i < 0 || i >= s.index))) ||
      !Array.isArray(s.errors) ||
      s.errors.some((i: number) => !Number.isInteger(i) || i < 0 || i > s.index) ||
      (s.undo && (s.index === 0 || s.run[s.index - 1]?.w !== s.undo.id)) ||
      typeof s.answer !== 'string' ||
      typeof s.mode !== 'string' ||
      typeof s.shown !== 'boolean' ||
      typeof s.quiz !== 'boolean' ||
      typeof s.sentences !== 'boolean' ||
      !Number.isInteger(s.score)
    )
      return null
    for (const [i, card] of s.run.entries()) {
      if (
        !byId.has(card.w) ||
        (card.retryOf !== undefined &&
          (!Number.isInteger(card.retryOf) ||
            card.retryOf < 0 ||
            card.retryOf >= i ||
            s.run[card.retryOf].w.rank !== card.w)) ||
        !Array.isArray(card.choices) ||
        !Array.isArray(card.accepted) ||
        typeof card.prompt !== 'string' ||
        typeof card.answer !== 'string'
      )
        return null
      card.w = byId.get(card.w)
    }
    return s
  } catch {
    return null
  }
}
export const sessionKey = (daily: boolean) =>
  daily ? 'wort-session-review' : 'wort-session-practice'
export function readSession(daily: boolean) {
  try {
    return decodeSession(localStorage.getItem(sessionKey(daily)))
  } catch {
    return null
  }
}
