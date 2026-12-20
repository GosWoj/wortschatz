import { words, type Word } from '../model.ts'

type Verb = Word['verbs'][number]
const auxiliaries = new Map(
  words
    .flatMap((w) => w.verbs)
    .filter((v) => ['haben', 'sein', 'werden'].includes(v.verb))
    .map((v) => [v.verb, v.forms]),
)

export function conjugate(v: Verb) {
  const infinitive = v.verb.replace(/^sich /, '')
  function compound(auxiliary: string, final: string) {
    const forms = auxiliaries.get(auxiliary)
    if (!forms) throw new Error('Missing auxiliary ' + auxiliary)
    return forms.map((finite, i) => {
      const pronoun = v.verb.startsWith('sich ') ? v.forms[i]?.split(' ')[1] : ''
      return [finite, pronoun, final].filter(Boolean).join(' ')
    })
  }
  return [
    { name: 'Präsens', forms: v.forms, example: v.presentExample },
    { name: 'Perfekt', forms: compound(v.auxiliary, v.participle), example: v.lines[0] },
    { name: 'Präteritum', forms: v.pastForms, example: v.lines[1] },
    { name: 'Futur I', forms: compound('werden', infinitive), example: v.lines[2] },
  ] as const
}
