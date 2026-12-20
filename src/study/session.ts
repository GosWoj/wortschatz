import { z } from 'zod'
import { dimensions, count } from '../progress/schema.ts'
import { decks, quizzes, conversions, mixed } from './practice.ts'
import { focuses } from './adaptive.ts'
import { listening, gaps, dictation, conjugations } from './drills.ts'
import { byId } from '../model.ts'
import type { Card } from './practice.ts'

export type Session = {
  run: Card[]
  index: number
  answer: string
  shown: boolean
  quiz: boolean
  sentences: boolean
  mode: string
  hard?: number[]
  errors: number[]
}
export function encodeSession(session: Session) {
  return JSON.stringify({ ...session, run: session.run.map((c) => ({ ...c, w: c.w.rank })) })
}
const modes = new Set([
  ...decks,
  ...quizzes,
  ...conversions,
  mixed,
  ...focuses,
  listening,
  gaps,
  dictation,
  conjugations,
])
const mode = z.string().refine((value) => modes.has(value))
const savedCard = z.object({
  ...dimensions,
  mode: mode.optional(),
  w: count.refine((id) => byId.has(id)),
  label: z.string(),
  prompt: z.string(),
  answer: z.string().min(1),
  solution: z.string().optional(),
  explain: z.string(),
  speak: z.string(),
  accepted: z.array(z.string()).min(1),
  choices: z.array(z.string()),
  retryOf: count.optional(),
  cue: z.string().optional(),
})
const savedSession = z.object({
  run: z.array(savedCard).min(1).max(100),
  index: count,
  answer: z.string(),
  shown: z.boolean(),
  quiz: z.boolean(),
  sentences: z.boolean(),
  mode,
  hard: z.array(count).optional(),
  errors: z.array(count),
})
export function decodeSession(raw: string | null): Session | null {
  if (!raw) return null
  try {
    const s = savedSession.parse(JSON.parse(raw))
    const grades = [...s.errors, ...(s.hard ?? [])]
    if (
      new Set(grades).size !== grades.length ||
      (!s.shown && s.errors.includes(s.index)) ||
      s.index >= s.run.length ||
      s.hard?.some((i) => i >= s.index) ||
      s.errors.some((i) => i > s.index)
    )
      return null
    const origins = new Set<number>()
    for (const [index, c] of s.run.entries()) {
      const origin = c.retryOf
      if (origin === undefined) continue
      if (
        origin >= index ||
        origin >= s.index ||
        origins.has(origin) ||
        s.run[origin]?.retryOf !== undefined ||
        s.run[origin]?.w !== c.w
      )
        return null
      origins.add(origin)
    }
    if (s.run.length - origins.size > 50) return null
    return { ...s, run: s.run.map((c) => ({ ...c, w: byId.get(c.w)! })) }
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
