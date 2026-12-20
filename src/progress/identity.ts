import { exerciseId, type ExerciseId } from '../study/modes.ts'
export const persons = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'] as const
export const tenseNames = ['Präsens', 'Perfekt', 'Präteritum', 'Futur I'] as const
type Register = 'formal' | 'informal' | 'shared'
export type Dimension = {
  exerciseId?: ExerciseId
  verb?: string
  tense?: (typeof tenseNames)[number]
  person?: (typeof persons)[number]
  register?: Register
}
type Identity = Dimension & { mode: string; prompt: string; label?: string }
export function dimension({ verb, tense, person, register }: Dimension) {
  return {
    ...(verb && { verb }),
    ...(tense && { tense }),
    ...(person && { person }),
    ...(register && { register }),
  }
}
// Version 1 entries lack structured grammar data. Use the original prompt
// and label until the next grade upgrades that particular task.
export function sameSkill(a: Identity, b: Identity) {
  if (
    (a.exerciseId ?? exerciseId(a.mode) ?? a.mode) !==
    (b.exerciseId ?? exerciseId(b.mode) ?? b.mode)
  )
    return false
  if ((a.verb || a.register) && (b.verb || b.register)) {
    return (
      a.verb === b.verb && a.tense === b.tense && a.person === b.person && a.register === b.register
    )
  }
  return a.prompt === b.prompt && (!a.label || !b.label || a.label === b.label)
}
