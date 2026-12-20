import { exercise } from '../study/modes.ts'
import { z } from 'zod'
import { count, dimensions, timestamp } from './schema.ts'
import { byId } from '../library/catalogue.ts'
import { statuses, empty, type Progress } from './scheduling.ts'
export const storageKey = 'wortschatz.v1'
const skillSchema = z
  .object({
    ...dimensions,
    exerciseId: z.enum(Object.keys(exercise) as (keyof typeof exercise)[]).optional(),
    mode: z.string(),
    prompt: z.string(),
    label: z.string().optional(),
    rating: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    misses: count,
    last: timestamp,
  })
  .transform((skill) => (skill.exerciseId ? { ...skill, mode: exercise[skill.exerciseId] } : skill))
const entrySchema = z
  .object({
    status: z.enum(statuses),
    favorite: z.boolean(),
    reviews: count,
    correct: count,
    incorrect: count,
    last: timestamp,
    next: timestamp,
    interval: z.number().min(0).max(365),
    // Allow all persons and tenses of multiple verb variants in one record.
    skills: z.array(skillSchema).max(256).optional(),
  })
  .refine((e) => e.correct + e.incorrect === e.reviews)
const backupSchema = z.object({
  version: z.literal(1),
  target: z.int().min(1).max(1000).optional(),
  entries: z.record(
    z
      .string()
      .regex(/^[1-9]\d*$/)
      .refine((id) => byId.has(Number(id))),
    entrySchema,
  ),
  activity: z.record(z.iso.date(), count),
})
export function parseBackup(raw: string): Progress {
  return backupSchema.parse(JSON.parse(raw))
}
export function save(store: Pick<Storage, 'setItem'>, p: Progress) {
  store.setItem(storageKey, JSON.stringify(p))
}
export function load(store: Pick<Storage, 'getItem'>) {
  return parseBackup(store.getItem(storageKey) ?? JSON.stringify(empty))
}
