export const exercise = {
  toEnglish: 'German → English',
  toGerman: 'English → German',
  articles: 'Noun articles',
  plurals: 'Plurals',
  present: 'Verb conjugations',
  comparisons: 'Adjective comparisons',
  cases: 'Prepositions and cases',
  nouns: 'Articles and plurals',
  tenses: 'Tenses',
  plural: 'Singular → Plural',
  singular: 'Plural → Singular',
  formal: 'Informal → Formal',
  informal: 'Formal → Informal',
  listening: 'Listening',
  gaps: 'Sentence gaps',
  verbs: 'Verb forms',
  dictation: 'Transcription',
} as const
export type ExerciseId = keyof typeof exercise
const ids = new Map<string, ExerciseId>()
for (const key of Object.keys(exercise) as ExerciseId[]) ids.set(exercise[key], key)
export function exerciseId(mode: string) {
  return ids.get(mode)
}
