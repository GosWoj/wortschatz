import { words, phrases, type Item } from './catalogue.ts'
import { statuses, blank, type Progress } from '../progress/scheduling.ts'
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
    ...w.verbs.flatMap((v) => [v.verb, ...v.forms, ...v.pastForms, v.participle]),
    w.comparison?.comparative,
    w.comparison?.superlative,
  ]
    .filter((s): s is string => !!s)
    .map(normalize),
)
function matchesProgress(f: Filters, p: Progress, w: Item) {
  const e = p.entries[w.rank] ?? blank
  return (!f.status || f.status.split('|').includes(e.status)) && (!f.favorite || e.favorite)
}
function byProgress(p: Progress) {
  const score = (w: Item) => statuses.indexOf(p.entries[w.rank]?.status ?? statuses[0])
  return (a: Item, b: Item) => score(b) - score(a)
}
export function filterWords(f: Filters, p: Progress) {
  const q = normalize(f.query)
  const list = words.filter((w) => {
    return (
      (!f.kind || w.kind.includes(f.kind)) &&
      (!f.level || w.level === f.level) &&
      (!f.topic || w.topic === f.topic) &&
      (!f.gender ||
        w.article
          .split('/')
          .includes(
            ['der', 'die', 'das', 'die (plural)'][genders.indexOf(f.gender)] ?? 'unknown',
          )) &&
      (!f.type ||
        w.verbs.some((v) => normalize(v.kind).split(/\W+/).includes(normalize(f.type)))) &&
      matchesProgress(f, p, w) &&
      (!q || index[w.rank - 1]?.some((t) => t.includes(q)))
    )
  })
  if (f.sort === 'German A–Z') list.sort((a, b) => a.de.localeCompare(b.de, 'de'))
  else if (f.sort === 'Learning progress') list.sort(byProgress(p))
  else if (q)
    list.sort(
      (a, b) => Number(index[b.rank - 1]?.includes(q)) - Number(index[a.rank - 1]?.includes(q)),
    )
  return list
}
export const phraseInitial = { ...initial, sort: 'Situation' }
export function filterPhrases(f: Filters, p: Progress) {
  const q = normalize(f.query)
  const list = phrases.filter((w) => {
    return (
      (!f.topic || f.topic === w.topic) &&
      (!f.kind || (f.kind === 'Shared wording') === !!w.german.shared) &&
      matchesProgress(f, p, w) &&
      [w.en, w.de, w.german.formal ?? ''].some((s) => normalize(s).includes(q))
    )
  })
  if (f.sort === 'English A–Z') list.sort((a, b) => a.en.localeCompare(b.en))
  if (f.sort === 'Learning progress') list.sort(byProgress(p))
  return list
}
export function toggleStatus(value: string, status: string) {
  const selected = value ? value.split('|') : statuses
  const next = statuses.filter((s) => (s === status ? !selected.includes(s) : selected.includes(s)))
  return next.length === statuses.length ? '' : next.join('|')
}
