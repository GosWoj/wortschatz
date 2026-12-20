import { shuffle } from './shuffle.ts'
import { conjugate } from './conjugation.ts'
import type { Word } from '../model.ts'
import { persons } from '../progress/identity.ts'
import { exercise } from './modes.ts'
import type { Card } from './practice.ts'
export function verbCards(w: Word, presentOnly = false): Card[] {
  return w.verbs.flatMap((v) =>
    (presentOnly ? [{ name: 'Präsens' as const, forms: v.forms }] : conjugate(v)).flatMap(
      ({ name, forms }) =>
        forms.flatMap((form, i) => {
          if (v.kind.includes('3rd person') && i !== 2) return []
          return [
            {
              w,
              mode: presentOnly ? exercise.present : exercise.verbs,
              verb: v.verb,
              tense: name,
              person: persons[i],
              label: (presentOnly ? 'Present tense' : name) + ' · ' + v.verb + ' – ' + v.en,
              prompt: persons[i] + ' ___',
              answer: form,
              solution: persons[i] + ' ' + form,
              speak: persons[i].split('/')[0] + ' ' + form,
              accepted: [
                form,
                persons[i] + ' ' + form,
                ...persons[i].split('/').map((person) => person + ' ' + form),
              ],
              choices: [
                form,
                ...shuffle([...new Set(forms)].filter((x) => x !== form)).slice(0, 3),
              ],
              explain: v.pattern,
            },
          ]
        }),
    ),
  )
}
