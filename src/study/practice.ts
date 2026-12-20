import { variants, normalize, type Item, type Phrase, type Word } from '../model.ts'
import { persons, type Dimension } from '../progress/identity.ts'
export { persons }
const tenses = ['Perfekt', 'Präteritum', 'Futur I']
export const decks = [
  'German → English',
  'English → German',
  'Noun articles',
  'Plurals',
  'Verb conjugations',
  'Adjective comparisons',
  'Prepositions and cases',
]
export const translations = decks.slice(0, 2)
export const mixed = 'Mixed directions'
export const singular = 'Plural → Singular'
export const quizzes = [
  'Articles and plurals',
  'Verb conjugations',
  'Tenses',
  'Prepositions and cases',
  ...translations,
  'Singular → Plural',
  singular,
]
export type Card = Dimension & {
  cue?: string
  mode?: string
  retryOf?: number
  w: Item
  label: string
  prompt: string
  answer: string
  solution?: string
  choices: string[]
  explain: string
  speak: string
  accepted: string[]
}
export function shuffle<T>(input: T[]) {
  const a = [...input]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function questions(w: Word, mode: string) {
  const result: Card[] = []
  function add(
    label: string,
    prompt: string,
    answer: string,
    choices: string[] = [],
    explain = w.note,
    speak = w.de,
    accepted = [answer],
    solution = answer,
    skill = mode,
  ) {
    result.push({
      w,
      mode: skill,
      label,
      prompt,
      answer,
      choices: [...new Set(choices)],
      explain,
      speak,
      accepted,
      solution,
    })
  }
  if (mode === decks[0]) {
    const meanings = w.en.split(/, |; | \/ /)
    add('Translate into English', w.de, w.en, [], w.note, w.de, [
      w.en,
      ...meanings.flatMap((m) => [m, m.replace(/^to /, '')]),
    ])
  }
  if (mode === decks[1])
    add('Translate into German', w.en, w.de, [], w.note, w.de, [w.de, ...w.de.split(' / ')])
  const noun = w.de.split(' / ').find((s) => /^(der|die|das) /.test(s))
  if (noun && ['der', 'die', 'das'].includes(w.article)) {
    if (mode === decks[2] || mode === quizzes[0])
      add(
        'Choose the article',
        '___ ' + noun.slice(4) + ' · ' + w.en,
        w.article,
        ['der', 'die', 'das'],
        w.note,
        noun,
        [w.article],
        noun,
        decks[2],
      )
    if (
      [decks[3], quizzes[0], 'Singular → Plural', singular].includes(mode) &&
      !w.plural.includes('with definite article')
    ) {
      const forms = w.plural
        .replace(/\s*\([^)]*\)/g, '')
        .split(/; | \/ /)
        .map((s) => s.replace(' with numbers', ''))
        .filter((s) => !s.includes('no usual plural'))
      if (forms.length && mode !== singular)
        add(
          'Give a plural',
          noun + ' · ' + w.en,
          w.plural,
          [],
          [w.plural.includes('(') ? w.plural : '', w.note].filter(Boolean).join(' · '),
          forms.map((f) => 'die ' + f).join(', '),
          forms.flatMap((f) => [f, 'die ' + f]),
          forms.map((f) => 'die ' + f).join(' / '),
          decks[3],
        )
      if (mode === singular || mode === quizzes[0]) {
        const nouns = w.de.split(' / ').filter((s) => s.startsWith(w.article + ' '))
        forms.forEach((f, i) => {
          const target = nouns[i] ?? noun
          add(
            'Give the singular with its article',
            'die ' + f + ' · ' + w.en,
            target,
            [],
            w.note,
            target,
            [target],
            target,
            singular,
          )
        })
      }
    }
  }
  const c = w.comparison
  if (mode === decks[5] && c)
    for (const key of ['comparative', 'superlative'] as const)
      if (c[key]) add('Give the ' + key, c.positive, c[key], [], c.note, c[key])
  const cases = ['Dativ', 'Akkusativ', 'Genitiv', 'Nominativ']
  if (mode === decks[6] && w.kind.includes('Preposition')) {
    const match = w.note.match(/^\S+ \+ (Dativ|Akkusativ|Genitiv)\b/)
    if (match && !/;| or |,/.test(w.note)) {
      function caseCard(label: string, answer: string) {
        const solution = w.de + ' + ' + answer
        add(
          label,
          w.de,
          answer,
          cases,
          w.note === solution ? '' : w.note,
          w.de + ', ' + answer,
          [answer],
          solution,
        )
      }
      if (w.note.includes('(location) / Akkusativ (direction)')) {
        caseCard('Which case indicates location?', 'Dativ')
        caseCard('Which case indicates direction?', 'Akkusativ')
      } else if (!w.note.includes('/'))
        caseCard('Which case is listed for this preposition?', match[1])
    }
  }
  for (const v of w.verbs) {
    const verb = v.verb + ' – ' + v.en
    if (mode === decks[4])
      v.forms.forEach((form, i) => {
        if (v.kind.includes('3rd person') && i !== 2) return
        add(
          'Present tense · ' + verb,
          persons[i] + ' ___',
          form,
          [form, ...shuffle([...new Set(v.forms)].filter((x) => x !== form)).slice(0, 3)],
          v.pattern,
          persons[i].split('/')[0] + ' ' + form,
          [form],
          persons[i] + ' ' + form,
        )
        Object.assign(result[result.length - 1], {
          verb: v.verb,
          tense: 'Präsens',
          person: persons[i],
        })
      })
    if (mode === quizzes[2])
      v.lines.forEach((line, i) => {
        add('Identify the tense · ' + verb, line, tenses[i], tenses, v.pattern, tenses[i])
        if (v.lines.every((s) => /^Ich \p{L}+ /u.test(s))) {
          const options = v.lines.map((s) => s.split(' ')[1])
          if (new Set(options).size === 3)
            add(
              tenses[i] + ' · ' + verb,
              line.replace(/^Ich \S+/, 'Ich ___'),
              options[i],
              options,
              v.pattern,
              line,
              [options[i]],
              line,
            )
        }
      })
    if (mode === decks[6]) {
      for (const m of v.pattern.matchAll(
        /(?:^|; )([a-zäöüß]+) \+ (Dativ|Akkusativ|Genitiv|Nominativ)\b/g,
      )) {
        add(
          'Which case completes this pattern?',
          v.verb + ' + ' + m[1] + ' + ___',
          m[2],
          cases,
          v.pattern
            .split('; ')
            .filter((part) => part !== m[1] + ' + ' + m[2])
            .join('; '),
          [v.verb, m[1], m[2]].join(', '),
          [m[2]],
          [v.verb, m[1], m[2]].join(' + '),
        )
      }
      // Only hide a preposition when a single documented pattern matches the example.
      const pattern = v.pattern.replace(v.verb + ' ', '')
      const prep = pattern.match(/^([a-zäöüß]+) \+ (Dativ|Akkusativ)(?:; [^+]*)?$/)
      if (prep) {
        const line = v.lines[1]
        const parts = line.split(' ' + prep[1] + ' ')
        if (parts.length === 2)
          add(
            'Complete the workbook example · ' + v.verb,
            parts.join(' ___ '),
            prep[1],
            [],
            v.pattern,
            line,
            [prep[1]],
            line,
          )
      }
    }
  }
  return result
}
export function accepts(card: Card, s: string) {
  return card.accepted.some((x) => matchesExample(x, s))
}

export const conversions = ['Informal → Formal', 'Formal → Informal']
export function phraseCards(w: Phrase, mode: string, register: string): Card[] {
  const base = { w, mode, choices: [], explain: w.note ?? '' }
  if (conversions.includes(mode)) {
    if (!w.german.formal) return []
    const [prompt, answer] =
      mode === conversions[0] ? [w.de, w.german.formal] : [w.german.formal, w.de]
    return [
      { ...base, label: mode, prompt, answer, accepted: [answer], speak: answer, explain: w.en },
    ]
  }
  return variants(w, register).map(({ label, text }) => {
    const reverse = mode === decks[1]
    const answer = reverse ? text : w.en
    return {
      ...base,
      register: w.german.shared ? 'shared' : text === w.german.formal ? 'formal' : 'informal',
      label: mode + ' · ' + label,
      prompt: reverse ? w.en : text,
      answer,
      speak: text,
      accepted: [answer],
    }
  })
}
export function matchesExample(a: string, b: string) {
  const clean = (s: string) =>
    normalize(s)
      .replace(/[.!?,]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  return clean(a) === clean(b)
}
