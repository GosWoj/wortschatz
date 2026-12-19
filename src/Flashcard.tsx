import { useLayoutEffect, useRef } from 'react'
import { RotateCw } from 'lucide-react'
import { phrases } from './model.ts'
import { Sound } from './shared.tsx'
import type { Card } from './practice.ts'
import examples from './exampleTranslations.json'

const translations: Record<string, string> = examples
const sentences = Object.entries(translations)

function example(card: Card) {
  const w = card.w
  if ('german' in w) return
  const verb = w.verbs.find((v) => card.label.includes('· ' + v.verb + ' –')) ?? w.verbs[0]
  if (verb) {
    const line = verb.lines[1]
    if (translations[line]) return [line, translations[line]]
  }
  const noun = w.de.match(/^(?:der|die|das) (\p{L}+)$/u)?.[1]
  if (noun) {
    const match = sentences.find(([line]) => line.split(/[^\p{L}]+/u).includes(noun))
    if (match) return match
  }
  const phrase = phrases.find((p) => p.related.includes(w.rank))
  if (phrase) return [phrase.de, phrase.en]
}

export function Flashcard({
  card,
  shown,
  flip,
  english,
}: {
  card: Card
  shown: boolean
  flip: () => void
  english: boolean
}) {
  const face = useRef<HTMLDivElement>(null)
  const previous = useRef(shown)
  useLayoutEffect(() => {
    if (previous.current !== shown) face.current?.classList.add('turning')
    previous.current = shown
  }, [shown])
  const w = card.w
  const sample = shown && example(card)
  const solution = card.solution ?? card.answer
  const frontGerman = english || card.prompt === card.speak
  return (
    <div
      className="flash-body"
      onClick={(e) => {
        if (!(e.target as Element).closest('button')) flip()
      }}
    >
      <div key={String(shown)} ref={face} className="flash-face" aria-live="polite">
        <span className="flash-label">{card.label}</span>
        {shown ? (
          <>
            <h2>
              {solution}{' '}
              <Sound value={english ? card.answer : card.speak} lang={english ? 'en' : 'de'} />
            </h2>
            {card.prompt !== solution && !card.prompt.includes('___') && (
              <div className="flash-original">
                {card.prompt} {english && <Sound value={card.prompt} />}
              </div>
            )}
            {'plural' in w && w.plural && !card.prompt.includes(' · ') && (
              <small>Plural · {w.plural}</small>
            )}
            {sample && (
              <div className="flash-example">
                <span lang="de">{sample[0]}</span> <Sound value={sample[0]} />
                <small>{sample[1]}</small>
              </div>
            )}
            {'phrase' in w && w.phrase && (
              <div className="flash-example">
                {w.phrase.split(' = ')[0]} <Sound value={w.phrase.split(' = ')[0]} />
                <small>{w.phrase.split(' = ')[1]}</small>
              </div>
            )}
            {card.explain && <p>{card.explain}</p>}
          </>
        ) : (
          <>
            <h2>
              {card.prompt} {frontGerman && <Sound value={card.prompt} />}
            </h2>
            {'kind' in w && <small>{w.kind}</small>}
          </>
        )}
      </div>
      <button type="button" className="flash-turn" onClick={flip}>
        <RotateCw aria-hidden size={16} /> {shown ? 'Flip back' : 'Reveal answer'}
      </button>
    </div>
  )
}
