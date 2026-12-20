import { exercise } from './modes.ts'
export { verbCards } from './verbCards.ts'
import type { Item, Word } from '../model.ts'
import { phraseCards, type Card } from './practice.ts'
import sentences from '../exampleTranslations.json' with { type: 'json' }

export const listening = exercise.listening
export const gaps = exercise.gaps
export const conjugations = exercise.verbs
export const dictation = exercise.dictation

export function audioCards(w: Item, mode: string, register = 'Both'): Card[] {
  const texts =
    'german' in w ? phraseCards(w, exercise.toEnglish, register).map((c) => c.prompt) : [w.de]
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
