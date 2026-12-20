import { z } from 'zod'
import { persons, tenseNames } from './identity.ts'

export const dimensions = {
  verb: z.string().optional(),
  tense: z.enum(tenseNames).optional(),
  person: z.enum(persons).optional(),
  register: z.enum(['shared', 'formal', 'informal']).optional(),
}
export const count = z.int().nonnegative()
export const timestamp = count.max(8.64e15)
