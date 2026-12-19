import phraseData from './phrases.json' with { type: 'json' }
import data from './words.json' with { type: 'json' }
export type Word = (typeof data)[number]
export const words: Word[] = data
// Phrase IDs occupy a separate range. Never use array position as a progress key.
export const phrases = phraseData.map((row) => ({
  ...row,
  rank: 1000 + Number(row.id.slice(7)),
  de: row.german.shared ?? row.german.informal!,
  en: row.english,
  topic: row.situation,
}))
export type Phrase = (typeof phrases)[number]
export type Item = Word | Phrase
export const catalogue: Item[] = [...words, ...phrases]
export const byId = new Map(catalogue.map((item) => [item.rank, item]))
export const situations = [...new Set(phrases.map((p) => p.topic))]
export const registers = ['Both', 'Informal', 'Formal']
export const statuses = ['Not learned', 'Learning', 'Mastered']
export const ratings = ['Again', 'Hard', 'Got it']
export const blank = {
  status: statuses[0],
  favorite: false,
  reviews: 0,
  correct: 0,
  incorrect: 0,
  last: 0,
  next: 0,
  interval: 0,
}
export type Skill = {
  mode: string
  prompt: string
  label?: string
  rating: number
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
export const storageKey = 'wortschatz.v1'
export const day = 86400000
export function dateKey(now: number) {
  const d = new Date(now)
  return new Date(now - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function mark(e: Entry, status: string, now = Date.now()) {
  const interval = status === statuses[2] ? 30 : 0
  return { ...e, status, interval, next: status === statuses[0] ? 0 : now + interval * day }
}
export function intervalDays(e: Entry, rating: number) {
  return Math.min(
    365,
    [
      1 / 144,
      Math.max(0.5, e.interval * 0.6),
      Math.max(1, e.interval * 2),
      Math.max(4, e.interval * 3),
    ][rating],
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
  rating: number,
  now = Date.now(),
  task?: Pick<Skill, 'mode' | 'prompt' | 'label'>,
): Progress {
  const e = p.entries[id] ?? blank
  const days = intervalDays(e, rating)
  const entry: Entry = {
    ...e,
    status: statuses[days >= 21 ? 2 : 1],
    reviews: e.reviews + 1,
    correct: e.correct + Number(rating > 0),
    incorrect: e.incorrect + Number(!rating),
    last: now,
    next: Math.round(now + days * day),
    interval: days,
  }
  if (task) {
    const skills = e.skills ?? []
    const previous = skills.find((s) => s.mode === task.mode)
    const result = {
      mode: task.mode,
      prompt: task.prompt,
      ...(task.label && { label: task.label }),
      rating,
      misses: (previous?.misses ?? 0) + Number(rating === 0),
      last: now,
    }
    entry.skills = [result, ...skills.filter((s) => s.mode !== task.mode)]
    // A correct answer in another skill must not postpone a missed one.
    for (const skill of entry.skills.slice(1)) {
      if (skill.rating === 0) {
        entry.status = statuses[1]
        entry.next = Math.min(entry.next, skill.last + 600000)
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
export function parseBackup(raw: string): Progress {
  const p = JSON.parse(raw)
  const object = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v)
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0
  if (p?.version !== 1 || !object(p.entries) || !object(p.activity)) throw Error('Invalid file')
  if (p.target !== undefined && (!Number.isInteger(p.target) || p.target < 1 || p.target > 1000))
    throw Error('Invalid target')
  for (const [id, e] of Object.entries<Entry>(p.entries)) {
    if (
      !/^[1-9]\d*$/.test(id) ||
      !byId.has(+id) ||
      !e ||
      !statuses.includes(e.status) ||
      typeof e.favorite !== 'boolean' ||
      ![e.reviews, e.correct, e.incorrect, e.last, e.next].every(count) ||
      e.next > 8.64e15 ||
      e.last > 8.64e15 ||
      e.correct + e.incorrect !== e.reviews ||
      (e.skills !== undefined &&
        (!Array.isArray(e.skills) ||
          e.skills.length > 32 ||
          e.skills.some(
            (s) =>
              !s ||
              typeof s.mode !== 'string' ||
              typeof s.prompt !== 'string' ||
              (s.label !== undefined && typeof s.label !== 'string') ||
              !count(s.last) ||
              !count(s.misses) ||
              ![0, 1, 2].includes(s.rating),
          ))) ||
      !Number.isFinite(e.interval) ||
      e.interval < 0 ||
      e.interval > 365
    )
      throw Error('Invalid word')
  }
  for (const [date, n] of Object.entries<number>(p.activity))
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !count(n)) throw Error('Invalid activity')
  return p
}
export function save(store: Pick<Storage, 'setItem'>, p: Progress) {
  store.setItem(storageKey, JSON.stringify(p))
}
export function load(store: Pick<Storage, 'getItem'>) {
  return parseBackup(store.getItem(storageKey) ?? JSON.stringify(empty))
}
export const classes = [
  'Verb',
  'Noun',
  'Adjective',
  'Adverb',
  'Preposition',
  'Pronoun',
  'Determiner',
  'Conjunction',
  'Interjection',
]
export const levels = [...new Set(words.map((w) => w.level))].sort()
export const topics = [...new Set(words.map((w) => w.topic))].sort()
export const genders = ['Masculine', 'Feminine', 'Neuter', 'Plural only']
export const types = [
  'Regular',
  'Irregular',
  'Strong',
  'Mixed',
  'Modal',
  'Separable',
  'Reflexive',
  'Auxiliary',
]
export const initial = {
  query: '',
  kind: '',
  level: '',
  topic: '',
  gender: '',
  type: '',
  status: '',
  favorite: false,
  register: 'Both',
  sort: 'Frequency',
}
export type Filters = typeof initial
export const normalize = (s: string) =>
  s.toLowerCase().replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ')
const index = words.map((w) =>
  [
    w.de,
    w.en,
    w.plural,
    ...w.verbs.flatMap((v) => [
      v.verb,
      ...v.forms,
      // Perfekt normally ends in the participle. Index the finite past verb
      // only with a known subject, avoiding auxiliary matches across the deck.
      v.lines[0]
        .replace(/[.!?]$/, '')
        .split(' ')
        .at(-1),
      v.lines[1].startsWith('Ich ') ? v.lines[1].split(' ')[1] : '',
    ]),
    w.comparison?.comparative,
    w.comparison?.superlative,
  ]
    .filter(Boolean)
    .map((s) => normalize(s!)),
)
export function filterWords(f: Filters, p: Progress) {
  const q = normalize(f.query)
  const list = words.filter((w) => {
    const e = p.entries[w.rank] ?? blank
    return (
      (!f.kind || w.kind.includes(f.kind)) &&
      (!f.level || w.level === f.level) &&
      (!f.topic || w.topic === f.topic) &&
      (!f.gender ||
        w.article
          .split('/')
          .includes(['der', 'die', 'das', 'die (plural)'][genders.indexOf(f.gender)])) &&
      (!f.type ||
        w.verbs.some((v) => normalize(v.kind).split(/\W+/).includes(normalize(f.type)))) &&
      (!f.status || f.status.split('|').includes(e.status)) &&
      (!f.favorite || e.favorite) &&
      (!q || index[w.rank - 1].some((t) => t.includes(q)))
    )
  })
  const score = (w: Word) => statuses.indexOf(p.entries[w.rank]?.status ?? statuses[0])
  if (f.sort === 'German A–Z') list.sort((a, b) => a.de.localeCompare(b.de, 'de'))
  else if (f.sort === 'Learning progress') list.sort((a, b) => score(b) - score(a))
  else if (q)
    list.sort(
      (a, b) => Number(index[b.rank - 1].includes(q)) - Number(index[a.rank - 1].includes(q)),
    )
  return list
}
export const phraseInitial = { ...initial, sort: 'Situation' }
export function filterPhrases(f: Filters, p: Progress) {
  const q = normalize(f.query)
  const list = phrases.filter((w) => {
    const e = p.entries[w.rank] ?? blank
    return (
      (!f.topic || f.topic === w.topic) &&
      (!f.kind || (f.kind === 'Shared wording') === !!w.german.shared) &&
      (!f.status || f.status.split('|').includes(e.status)) &&
      (!f.favorite || e.favorite) &&
      [w.en, w.de, w.german.formal ?? ''].some((s) => normalize(s).includes(q))
    )
  })
  if (f.sort === 'English A–Z') list.sort((a, b) => a.en.localeCompare(b.en))
  if (f.sort === 'Learning progress')
    list.sort(
      (a, b) =>
        statuses.indexOf(p.entries[b.rank]?.status ?? statuses[0]) -
        statuses.indexOf(p.entries[a.rank]?.status ?? statuses[0]),
    )
  return list
}
export function variants(w: Phrase, register: string) {
  if (w.german.shared) return [{ label: 'Both', text: w.de }]
  return [
    { label: 'Informal · du', text: w.de },
    { label: 'Formal · Sie', text: w.german.formal! },
  ].filter((v) => register === 'Both' || v.label.startsWith(register))
}

// Undo only the last item's scheduling change and its activity count.
export function undoReview(
  p: Progress,
  id: number,
  previous: Entry | undefined,
  when: number,
): Progress {
  const current = p.entries[id]
  if (current?.last !== when) return p
  const entries = { ...p.entries }
  if (!previous && !current.favorite) delete entries[id]
  else entries[id] = { ...(previous ?? blank), favorite: current.favorite }
  const activity = { ...p.activity }
  const key = dateKey(when)
  if (activity[key] > 1) activity[key]--
  else delete activity[key]
  return { ...p, entries, activity }
}

export function toggleStatus(value: string, status: string) {
  const selected = value ? value.split('|') : statuses
  const next = statuses.filter((s) => (s === status ? !selected.includes(s) : selected.includes(s)))
  return next.length === statuses.length ? '' : next.join('|')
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
        p.entries[b.rank].incorrect - p.entries[a.rank].incorrect ||
        p.entries[b.rank].last - p.entries[a.rank].last,
    )
}
