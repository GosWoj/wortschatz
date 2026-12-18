import { variants, normalize, type Item, type Phrase, type Word } from './model.ts'
export const persons = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie']
export const tenses = ['Perfekt', 'Präteritum', 'Futur I']
export const decks = [
  'German → English',
  'English → German',
  'Noun articles',
  'Plurals',
  'Verb conjugations',
  'Adjective comparisons',
  'Prepositions and cases',
]
export const quizzes = [
  'Articles and plurals',
  'Verb conjugations',
  'Tenses',
  'Prepositions and cases',
]
export type Card = {
  w: Item
  label: string
  prompt: string
  answer: string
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
  ) {
    result.push({
      w,
      label,
      prompt,
      answer,
      choices: [...new Set(choices)],
      explain,
      speak,
      accepted,
    })
  }
  if (mode === decks[0]) add('Translate into English', w.de, w.en)
  if (mode === decks[1]) add('Translate into German', w.en, w.de)
  const noun = w.de.split(' / ').find((s) => /^(der|die|das) /.test(s))
  if (noun && ['der', 'die', 'das'].includes(w.article)) {
    if (mode === decks[2] || mode === quizzes[0])
      add(
        'Choose the article',
        '___ ' + noun.slice(4) + ' · ' + w.en,
        w.article,
        ['der', 'die', 'das'],
        [noun, w.note].join(' '),
        noun,
      )
    if ((mode === decks[3] || mode === quizzes[0]) && !w.plural.includes('with definite article')) {
      const forms = w.plural
        .replace(/\s*\([^)]*\)/g, '')
        .split(/; | \/ /)
        .map((s) => s.replace(' with numbers', ''))
        .filter((s) => !s.includes('no usual plural'))
      if (forms.length)
        add(
          'Give a plural',
          noun + ' · ' + w.en,
          w.plural,
          [],
          w.note,
          forms.join(', '),
          forms.flatMap((f) => [f, 'die ' + f]),
        )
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
      if (w.note.includes('(location) / Akkusativ (direction)')) {
        add('Which case indicates location?', w.de, 'Dativ', cases)
        add('Which case indicates direction?', w.de, 'Akkusativ', cases)
      } else if (!w.note.includes('/'))
        add('Which case is listed for this preposition?', w.de, match[1], cases)
    }
  }
  for (const v of w.verbs) {
    if (mode === decks[4])
      v.forms.forEach((form, i) => {
        if (v.kind.includes('3rd person') && i !== 2) return
        add(
          'Present tense · ' + v.verb,
          persons[i] + ' ___',
          form,
          [form, ...shuffle([...new Set(v.forms)].filter((x) => x !== form)).slice(0, 3)],
          persons[i] + ' ' + form + ' · ' + v.pattern,
          persons[i].split('/')[0] + ' ' + form,
        )
      })
    if (mode === quizzes[2])
      v.lines.forEach((line, i) => {
        add('Identify the tense', line, tenses[i], tenses, v.verb + ' · ' + v.en, line)
        if (v.lines.every((s) => /^Ich \p{L}+ /u.test(s))) {
          const options = v.lines.map((s) => s.split(' ')[1])
          if (new Set(options).size === 3)
            add(
              tenses[i] + ' · ' + v.verb,
              line.replace(/^Ich \S+/, 'Ich ___'),
              options[i],
              options,
              line,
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
          v.pattern,
          v.verb,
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
            line + ' · ' + v.pattern,
            line,
          )
      }
    }
  }
  return result
}
export function accepts(card: Card, s: string) {
  return card.accepted.some((x) => normalize(x) === normalize(s))
}

export const conversions = ['Informal → Formal', 'Formal → Informal']
export function phraseCards(w: Phrase, mode: string, register: string): Card[] {
  const base = { w, choices: [], explain: w.note ?? '' }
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
