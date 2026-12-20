import { conjugate } from './conjugation.ts'
import type { Item, Word } from '../model.ts'
import { persons, shuffle, phraseCards, decks, type Card } from './practice.ts'
import sentences from '../exampleTranslations.json' with { type: 'json' }

export const listening = 'Listening'
export const gaps = 'Sentence gaps'
export const conjugations = 'Verb forms'
export const dictation = 'Transcription'

export function audioCards(w: Item, mode: string, register = 'Both'): Card[] {
  const texts = 'german' in w ? phraseCards(w, decks[0], register).map((c) => c.prompt) : [w.de]
  return texts.map((text) => ({
    w,
    mode,
    ...('german' in w
      ? {
          register: w.german.shared
            ? ('shared' as const)
            : text === w.german.formal
              ? ('formal' as const)
              : ('informal' as const),
        }
      : {}),
    label: mode === listening ? 'Listen and recall the meaning' : 'Write what you hear in German',
    prompt: '',
    answer: mode === listening ? w.en : text,
    speak: text,
    accepted: [mode === listening ? w.en : text],
    choices: [],
    explain: mode === listening ? '' : w.en,
  }))
}

export function sentenceCards(w: Word): Card[] {
  const translations: Record<string, string> = sentences
  return w.verbs.map((v) => {
    const line = v.lines[1]
    const finite = v.pastForms[0].split(' ')[0]
    return {
      w,
      mode: gaps,
      verb: v.verb,
      tense: 'Präteritum',
      label: 'Präteritum · ' + v.verb,
      prompt: line.replace(' ' + finite + ' ', ' ___ ').replace(' ' + finite + '.', ' ___.'),
      answer: finite,
      accepted: [finite],
      solution: line,
      speak: line,
      choices: [],
      explain: '',
      cue: translations[line],
    }
  })
}

export function verbCards(w: Word): Card[] {
  return w.verbs.flatMap((v) =>
    conjugate(v).flatMap(({ name, forms }) =>
      forms.flatMap((form, i) => {
        if (v.kind.includes('3rd person') && i !== 2) return []
        return [
          {
            w,
            mode: conjugations,
            verb: v.verb,
            tense: name,
            person: persons[i],
            label: name + ' · ' + v.verb + ' – ' + v.en,
            prompt: persons[i] + ' ___',
            answer: form,
            solution: persons[i] + ' ' + form,
            speak: persons[i].split('/')[0] + ' ' + form,
            accepted: [
              form,
              persons[i] + ' ' + form,
              ...persons[i].split('/').map((person) => person + ' ' + form),
            ],
            choices: [form, ...shuffle([...new Set(forms)].filter((x) => x !== form)).slice(0, 3)],
            explain: v.pattern,
          },
        ]
      }),
    ),
  )
}

export function hint(card: Card, level: number) {
  const answer = card.answer.split(/, |; | \/ /)[0]
  if (answer.length < 2) return 'One character'
  if (level === 1) return 'Starts with “' + answer[0] + '…”'
  return answer
    .split(' ')
    .map((word) => {
      const n = level === 2 ? 1 : Math.ceil(word.length / 2)
      return word.slice(0, n) + '·'.repeat(word.length - n)
    })
    .join(' ')
}
