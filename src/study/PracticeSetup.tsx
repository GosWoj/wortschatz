import { SessionLength } from './SessionLength'
import { exercise } from './modes.ts'
import { useState, useMemo } from 'react'
import { listening, gaps } from './drills.ts'
import {
  classes,
  levels,
  words,
  phrases,
  registers,
  situations,
  missedItems,
  type Item,
} from '../model.ts'
import { mixed, shuffle, conversions, type Card } from './practice.ts'
import { Select, type Props } from '../shared/shared.tsx'
import { cardsFor, mixedDeck } from './adaptive.ts'
import type { Selection } from './Study'
type SetupProps = Pick<Props, 'p'> & {
  scope: Selection | null
  quiz: boolean
  setQuiz: (value: boolean) => void
  sentences: boolean
  setSentences: (value: boolean) => void
  mode: string
  modes: string[]
  setMode: (mode: string) => void
  size: number

  setSize: (size: number) => void
  requestStart: (action: () => void) => void
  practiceMisses: (items: Item[]) => void
  start: (cards: Card[]) => void
  pref: string
}
export function PracticeSetup({
  scope,
  p,
  quiz,
  setQuiz,
  sentences,
  setSentences,
  mode,
  modes,
  setMode,
  size,

  setSize,
  requestStart,
  practiceMisses,
  start,
  pref,
}: SetupProps) {
  const converting = quiz && conversions.includes(mode)
  const [filtered, filter] = useState(!!scope)
  const subset = filtered && scope?.phrases === sentences ? scope : null
  const source = subset?.items ?? (sentences ? phrases : words)
  const [kind, setKind] = useState(''),
    [level, setLevel] = useState(''),
    [topic, setTopic] = useState(''),
    [register, setRegister] = useState(scope?.register ?? 'Both')
  const [focusMissed, setFocusMissed] = useState(location.hash === '#missed')
  const missed = useMemo(() => missedItems(p), [p])
  const baseMode = mode === mixed ? exercise.toEnglish : mode
  const eligible = useMemo(
    () =>
      source
        .filter((w) =>
          'german' in w
            ? !topic || w.topic === topic
            : (!kind || w.kind.includes(kind)) && (!level || level === w.level),
        )
        .filter((w) => {
          // Avoid constructing every tense and person before sampling a session.
          if (baseMode === exercise.verbs || baseMode === exercise.present)
            return 'verbs' in w && w.verbs.length > 0
          if (
            baseMode === exercise.toEnglish ||
            baseMode === exercise.toGerman ||
            baseMode === listening
          )
            return true
          return cardsFor(w, baseMode, register).length > 0
        }),
    [source, kind, level, topic, register, baseMode],
  )
  function begin() {
    try {
      localStorage.setItem('wort-size', String(size))
      localStorage.setItem(pref, mode)
    } catch {
      /* Continue in memory. */
    }

    const selected = shuffle(eligible).slice(0, size)
    start(
      mode === mixed
        ? mixedDeck(selected, register)
        : selected.map((w) => {
            const card = shuffle(cardsFor(w, baseMode, register))[0]
            return { ...card, choices: shuffle(card.choices) }
          }),
    )
  }
  const targeted = focusMissed && missed.length > 0
  const total = targeted ? missed.length : eligible.length
  const count = Math.min(size, total)
  return (
    <div className="panel block setup">
      {missed.length > 0 && (
        <button
          className={'box missed-toggle ' + (focusMissed ? 'selected' : '')}
          aria-pressed={focusMissed}
          onClick={() => setFocusMissed(!focusMissed)}
        >
          {focusMissed ? 'Back to all practice' : 'Frequently missed · ' + missed.length}
        </button>
      )}
      {focusMissed && missed.length > 0 ? (
        <>
          <h3>Frequently missed</h3>
          <p>German to English · Words and phrases with the most misses first.</p>
          <ol className="miss-list">
            {missed.slice(0, size).map((w) => (
              <li key={w.rank}>
                <span lang="de">{w.de}</span>
                <small>{p.entries[w.rank].incorrect} missed</small>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <div className="switch" role="group" aria-label="Practice type">
            {['Flashcards', 'Exercises'].map((s, i) => (
              <button
                key={s}
                aria-pressed={quiz === !!i}
                onClick={() => {
                  setQuiz(!!i)
                  setMode('')
                }}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="fields">
            <Select
              label="Collection"
              options={['Words', 'Phrases']}
              value={sentences ? 'Phrases' : 'Words'}
              change={(s) => {
                setSentences(s === 'Phrases')
                setMode('')
              }}
              all={false}
            />
            <Select
              label={quiz ? 'Exercise' : 'Practice mode'}
              options={modes}
              value={mode}
              change={setMode}
              all={false}
            />
          </div>
          {mode === listening && (
            <small>Play the German audio, then recall the meaning before flipping.</small>
          )}
          {mode === gaps && <small>Fill the missing verb using the English sentence.</small>}
          {mode === mixed && (
            <small>Alternate between German → English and English → German.</small>
          )}
          {subset && (
            <p>
              {subset.newOnly
                ? 'Unstudied words'
                : subset.items.length +
                  ' selected ' +
                  (sentences ? 'phrase' : 'word') +
                  (subset.items.length === 1 ? '' : 's')}{' '}
              · <button onClick={() => filter(false)}>Use full collection</button>
            </p>
          )}
          <div className="fields">
            {sentences ? (
              <>
                <Select label="Situation" options={situations} value={topic} change={setTopic} />
                {!converting && (
                  <Select
                    label="German forms"
                    all={false}
                    options={registers}
                    value={register}
                    change={setRegister}
                  />
                )}
              </>
            ) : (
              <>
                <Select label="Word class" value={kind} options={classes} change={setKind} />
                <Select label="CEFR level" value={level} options={levels} change={setLevel} />
              </>
            )}
          </div>
          {converting && (
            <p>
              Rewrite the sentence using {mode === exercise.formal ? 'Sie' : 'du'}. Only phrases
              with two distinct forms appear.
            </p>
          )}
        </>
      )}
      {total > 0 ? (
        <>
          <h3>Session length</h3>
          <SessionLength size={size} resize={setSize} />
          <p>
            {count} of {total}{' '}
            {(targeted ? 'missed item' : sentences ? 'eligible phrase' : 'eligible word') +
              (total === 1 ? '' : 's')}
          </p>
          <button
            className="primary"
            onClick={() => requestStart(targeted ? () => practiceMisses(missed) : begin)}
          >
            Start {targeted ? 'missed practice' : quiz ? 'exercise' : 'practice'}
          </button>
        </>
      ) : (
        <p role="status">No matching items. Try another mode or filter.</p>
      )}
    </div>
  )
}
