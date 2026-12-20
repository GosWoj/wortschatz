import { exerciseId } from '../study/modes.ts'
import { catalogue } from '../library/catalogue.ts'
import { dimension, sameSkill, type Dimension } from './identity.ts'
export const statuses = ['Not learned', 'Learning', 'Mastered'] as const
export type LearningStatus = (typeof statuses)[number]
const retryMinutes = 10
const masteryDays = 21
const longestIntervalDays = 365
export const ratings = ['Again', 'Hard', 'Got it']
export const blank = {
  status: statuses[0] as LearningStatus,
  favorite: false,
  reviews: 0,
  correct: 0,
  incorrect: 0,
  last: 0,
  next: 0,
  interval: 0,
}
export type Rating = 0 | 1 | 2
export type Skill = Dimension & {
  mode: string
  prompt: string
  label?: string
  rating: Rating
  misses: number
  last: number
}
export type Entry = typeof blank & { skills?: Skill[] }
export type Progress = {
  version: 1
  target?: number
  entries: Record<number, Entry>
  activity: Record<string, number>
}
export const empty: Progress = { version: 1, entries: {}, activity: {} }
export const day = 86400000
export function dateKey(now: number) {
  const d = new Date(now)
  return new Date(now - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function mark(e: Entry, status: LearningStatus, now = Date.now()) {
  const interval = status === statuses[2] ? 30 : 0
  return { ...e, status, interval, next: status === statuses[0] ? 0 : now + interval * day }
}
export function intervalDays(e: Entry, rating: Rating) {
  if (![0, 1, 2].includes(rating)) throw new RangeError('Invalid rating')
  return Math.min(
    longestIntervalDays,
    ([retryMinutes / 1440, Math.max(0.5, e.interval * 0.6), Math.max(1, e.interval * 2)] as const)[
      rating
    ],
  )
}
export function delayLabel(days: number) {
  if (days < 1 / 24) return Math.round(days * 1440) + ' min'
  if (days < 1) return Math.round(days * 24) + ' hr'
  return Number(days.toFixed(1)) + ' d'
}
export function review(
  p: Progress,
  id: number,
  rating: Rating,
  now = Date.now(),
  task?: Dimension & Pick<Skill, 'mode' | 'prompt' | 'label'>,
): Progress {
  const e: Entry = p.entries[id] ?? blank
  const days = intervalDays(e, rating)
  const entry: Entry = {
    ...e,
    status: statuses[days >= masteryDays ? 2 : 1],
    reviews: e.reviews + 1,
    // Hard counts as a successful recall with a shorter interval.
    correct: e.correct + Number(rating > 0),
    incorrect: e.incorrect + Number(!rating),
    last: now,
    next: Math.round(now + days * day),
    interval: days,
  }
  if (task) {
    const skills = e.skills ?? []
    const previous = skills.find((s) => sameSkill(s, task))
    const result = {
      ...dimension(task),
      ...(exerciseId(task.mode) && { exerciseId: exerciseId(task.mode) }),
      mode: task.mode,
      prompt: task.prompt,
      ...(task.label && { label: task.label }),
      rating,
      misses: (previous?.misses ?? 0) + Number(rating === 0),
      last: now,
    }
    entry.skills = [result, ...skills.filter((s) => s !== previous)]
    // A correct answer in another skill must not postpone a missed one.
    for (const skill of entry.skills.slice(1)) {
      if (skill.rating === 0) {
        entry.status = statuses[1]
        entry.next = Math.min(entry.next, skill.last + retryMinutes * 60000)
      }
    }
  }
  const key = dateKey(now)
  return {
    ...p,
    entries: { ...p.entries, [id]: entry },
    activity: { ...p.activity, [key]: (p.activity[key] ?? 0) + 1 },
  }
}
export function missedItems(p: Progress, latestOnly = false) {
  return catalogue
    .filter((w) => {
      const e = p.entries[w.rank]
      return (
        e?.incorrect &&
        (!latestOnly || (e.interval === intervalDays(e, 0) && e.status === statuses[1]))
      )
    })
    .sort(
      (a, b) =>
        (p.entries[b.rank]?.incorrect ?? 0) - (p.entries[a.rank]?.incorrect ?? 0) ||
        (p.entries[b.rank]?.last ?? 0) - (p.entries[a.rank]?.last ?? 0),
    )
}
