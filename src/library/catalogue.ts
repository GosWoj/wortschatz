import phraseData from '../phrases.json' with { type: 'json' }
import data from '../words.json' with { type: 'json' }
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
export function variants(w: Phrase, register: string) {
  if (w.german.shared) return [{ label: 'Both', text: w.de }]
  return [
    { label: 'Informal · du', text: w.de },
    { label: 'Formal · Sie', text: w.german.formal! },
  ].filter((v) => register === 'Both' || v.label.startsWith(register))
}
