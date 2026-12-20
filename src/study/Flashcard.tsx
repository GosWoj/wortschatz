import { sameSkill } from '../progress/identity.ts'
import { hint, listening, gaps } from './drills.ts'
import { useState, useLayoutEffect, useRef } from 'react'
import { RotateCw } from 'lucide-react'
import { blank, intervalDays, delayLabel, phrases, type Rating, type Entry } from '../model.ts'
import { Sound } from '../shared/shared.tsx'
import type { Card } from './practice.ts'
import examples from '../exampleTranslations.json'

const translations: Record<string, string> = examples
const sentences = Object.entries(translations)

function verbFor(card: Card) {
  const w = card.w
  if ('german' in w) return
  return (
    w.verbs.find((v) =>
      card.verb ? card.verb === v.verb : card.label.includes('· ' + v.verb + ' –'),
    ) ?? w.verbs[0]
  )
}
function example(card: Card) {
  const w = card.w
  if ('german' in w) return
  const verb = verbFor(card)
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
  return undefined
}

export function ratingText(rating: Rating, card: Card, entry: Entry = blank) {
  if (rating === 0) return card.retryOf === undefined ? 'Repeat soon' : 'In 10 min'
  if (rating === 1) return card.retryOf === undefined ? 'Repeat later' : 'Review later'
  if (
    entry.skills?.some((s) => s.rating === 0 && !sameSkill(s, { ...card, mode: card.mode ?? '' }))
  )
    return 'Review soon'
  const days = intervalDays(entry, rating)
  return days === 1 ? 'Tomorrow' : 'In ' + delayLabel(days)
}

function Highlight({ text }: { text: string }) {
  const match = text.match(/^(der|die|das) (.+)$/)
  if (!match) return <>{text}</>
  return (
    <>
      <span className={'a' + match[1]}>{match[1]}</span> {match[2]}
    </>
  )
}

export function Hint({ card, misses = 0 }: { card: Card; misses?: number }) {
  const [level, setLevel] = useState(0)
  const step = Math.min(3, level + Math.min(2, misses))
  return (
    <div className="card-hint">
      {level > 0 && <span role="status">{hint(card, step)}</span>}
      {(!level || step < 3) && (
        <button type="button" onClick={() => setLevel(level + 1)}>
          {level ? 'More help' : 'Show a hint'}
        </button>
      )}
    </div>
  )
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
  const audio = card.mode === listening
  const gap = card.mode === gaps
  const sample = !gap && shown ? example(card) : undefined
  const expression = 'phrase' in w && w.phrase ? w.phrase.split(' = ') : null
  const solution = card.solution ?? card.answer
  const original = audio ? card.speak : card.prompt
  const verb = verbFor(card)
  return (
    <div
      className={'flash-body ' + (shown ? 'answer-side' : 'prompt-side')}
      onClick={(e) => {
        if (!(e.target as Element).closest('button,details')) flip()
      }}
    >
      <div key={String(shown)} ref={face} className="flash-face" aria-live="polite">
        <span className="flash-label">{shown ? 'Answer' : card.label}</span>
        {shown ? (
          <>
            <h2>
              <Highlight text={solution} />{' '}
              <Sound value={english ? card.answer : card.speak} lang={english ? 'en' : 'de'} />
            </h2>
            {original !== solution && !original.includes('___') && (
              <div className="flash-original">
                <Highlight text={original} /> {english && <Sound value={original} />}
              </div>
            )}
            {card.cue && <small>{card.cue}</small>}
            {'plural' in w && w.plural && !original.includes(' · ') && (
              <small>Plural · {w.plural}</small>
            )}
            {verb && (
              <small>
                Perfekt · <b className="auxiliary">{verb.auxiliary}</b> {verb.participle}
              </small>
            )}
            {(sample || expression || card.explain) && (
              <details className="card-notes">
                <summary>Examples and notes</summary>
                {sample && (
                  <div className="flash-example">
                    <span lang="de">{sample[0]}</span> <Sound value={sample[0]} />
                    <small>{sample[1]}</small>
                  </div>
                )}
                {expression && expression[0] !== sample?.[0] && (
                  <div className="flash-example">
                    {expression[0]} <Sound value={expression[0]} />
                    <small>{expression[1]}</small>
                  </div>
                )}
                {card.explain && <p>{card.explain}</p>}
              </details>
            )}
          </>
        ) : (
          <>
            {audio ? (
              <Sound value={card.speak} listen />
            ) : (
              <h2>
                <Highlight text={card.prompt} />{' '}
                {(english || card.prompt === card.speak) && <Sound value={card.prompt} />}
              </h2>
            )}
            {card.cue && <small>{card.cue}</small>}
            {'kind' in w && !gap && <small>{w.kind}</small>}
            <Hint card={card} />
          </>
        )}
      </div>
      <button
        type="button"
        className="flash-turn"
        aria-label={shown ? 'Flip back' : 'Reveal answer'}
        onClick={flip}
      >
        <RotateCw aria-hidden size={15} />
        {shown ? 'Flip back' : 'Tap to flip'}
      </button>
    </div>
  )
}
