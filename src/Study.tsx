import { useRef, useState, useEffect, useLayoutEffect, useMemo } from 'react'
import { Undo2, CalendarCheck } from 'lucide-react'
import {
  classes,
  levels,
  ratings,
  review,
  words,
  phrases,
  registers,
  situations,
  blank,
  intervalDays,
  delayLabel,
  undoReview,
  missedItems,
  type Item,
} from './model.ts'
import {
  decks,
  quizzes,
  questions,
  shuffle,
  accepts,
  phraseCards,
  translations,
  conversions,
  type Card,
} from './practice.ts'
import { Sound, Select, Favorite, controls, type Props } from './shared.tsx'

import { useAnswerViewport } from './useAnswerViewport.ts'
import { Goal } from './Goal.tsx'
import { Feedback } from './Feedback.tsx'
import { encodeSession, readSession, sessionKey, type Undo } from './session.ts'

export type Selection = { phrases: boolean; items: Item[]; register?: string; newOnly?: boolean }
type StudyProps = Props & {
  daily: boolean
  due: Item[]
  next: number
  scope: Selection | null
  learn: () => void
}
const sizes = [5, 10, 20, 50]
export function Study(props: StudyProps) {
  const answerForm = useAnswerViewport()
  const { daily, scope, p, update, due, next } = props
  const [quiz, setQuiz] = useState(!daily && location.hash === '#exercises')
  const [sentences, collection] = useState(scope?.phrases ?? false)
  const [filtered, filter] = useState(!!scope)
  const subset = filtered && scope?.phrases === sentences ? scope : null
  const source = daily ? due : (subset?.items ?? (sentences ? phrases : words))
  const modes = sentences
    ? quiz
      ? [...conversions, ...translations]
      : translations
    : quiz
      ? quizzes
      : decks
  const pref = 'wort-mode-' + (sentences ? 'phrases-' : '') + (quiz ? 'Exercises' : 'Flashcards')
  const [chosen, choose] = useState(() => {
    if (scope) return modes[0]
    try {
      return localStorage.getItem(pref) ?? ''
    } catch {
      return ''
    }
  })
  const mode = daily ? decks[0] : modes.includes(chosen) ? chosen : modes[0]
  const [kind, category] = useState(''),
    [level, levelSet] = useState(''),
    [topic, setTopic] = useState(''),
    [register, setRegister] = useState(scope?.register ?? 'Both')
  const [size, resize] = useState(() => {
    try {
      const n = Number(localStorage.getItem('wort-size'))
      return sizes.includes(n) ? n : 20
    } catch {
      return 20
    }
  })
  const [run, start] = useState<Card[] | null>(null)
  const [index, move] = useState(0),
    [answer, type] = useState(''),
    [shown, reveal] = useState(false),
    [score, points] = useState(0)
  const [undo, remember] = useState<Undo | null>(null)
  const [paused, pause] = useState(() => readSession(daily))
  const [errors, miss] = useState<number[]>([])
  const [saveError, report] = useState(false)
  const [focusMissed, focus] = useState(location.hash === '#missed')
  const missed = useMemo(() => missedItems(p), [p])
  const recent = useMemo(() => missedItems(p, true), [p])
  const key = sessionKey(daily)
  useLayoutEffect(() => {
    if (!run) return
    try {
      if (index === run.length) {
        localStorage.removeItem(key)
        pause(null)
      } else
        localStorage.setItem(
          key,
          encodeSession({ run, index, answer, shown, score, undo, quiz, sentences, mode, errors }),
        )
    } catch {
      report(true)
    }
  }, [run, index, answer, shown, score, undo, quiz, sentences, mode, errors, key])
  function resume() {
    if (!paused) return
    setQuiz(paused.quiz)
    collection(paused.sentences)
    choose(paused.mode)
    start(paused.run)
    move(paused.index)
    type(paused.answer)
    reveal(paused.shown)
    points(paused.score)
    miss(paused.errors)
    remember(paused.undo)
    pause(null)
    window.scrollTo(0, 0)
  }
  function stop() {
    pause(readSession(daily))
    reset()
    window.scrollTo(0, 0)
  }
  function discard() {
    try {
      localStorage.removeItem(key)
    } catch {
      report(true)
    }
    pause(null)
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState<(() => void) | null>(null)
  function requestStart(action: () => void) {
    if (!paused) return action()
    setPending(() => action)
    dialog.current?.showModal()
  }
  function practiceMisses(items: Item[]) {
    reset()
    setQuiz(false)
    collection(false)
    choose(decks[0])
    start(
      items
        .slice(0, size)
        .map((w) =>
          'german' in w ? phraseCards(w, decks[0], 'Both')[0] : questions(w, decks[0])[0],
        ),
    )
    window.scrollTo(0, 0)
  }
  function retry() {
    if (!run) return
    const cards = errors.map((i) => run[i])
    reset()
    start(cards.map((c) => ({ ...c, choices: shuffle(c.choices) })))
    window.scrollTo(0, 0)
  }
  const groups = useMemo(
    () =>
      source
        .filter(
          (w) =>
            daily ||
            ('german' in w
              ? !topic || w.topic === topic
              : (!kind || w.kind.includes(kind)) && (!level || level === w.level)),
        )
        .map((w) =>
          'german' in w ? phraseCards(w, mode, daily ? 'Both' : register) : questions(w, mode),
        )
        .filter((group) => group.length),
    [source, daily, kind, level, topic, register, mode],
  )
  const card = run?.[index]
  const converting = quiz && conversions.includes(mode)
  const compareWording = converting || (quiz && translations.includes(mode))
  const correct = card && accepts(card, answer)
  function reset() {
    miss([])
    type('')
    reveal(false)
    remember(null)
    move(0)
    points(0)
    start(null)
  }
  function begin() {
    try {
      localStorage.setItem('wort-size', String(size))
      if (!daily) localStorage.setItem(pref, mode)
    } catch {
      /* Continue in memory. */
    }
    reset()
    start(
      (daily ? groups : shuffle(groups)).slice(0, size).map((group) => {
        const q = shuffle(group)[0]
        return { ...q, choices: shuffle(q.choices) }
      }),
    )
    window.scrollTo(0, 0)
  }
  function submit(value: string) {
    if (shown || !card) return
    type(value)
    reveal(true)
    if (quiz && !compareWording) {
      const ok = accepts(card, value)
      update(review(p, card.w.rank, ok ? 2 : 0))
      if (ok) points(score + 1)
      else miss([...errors, index])
    }
  }
  function advance(n: number) {
    if (!card || !shown) return
    if (!quiz || compareWording) {
      const when = Date.now(),
        id = card.w.rank
      if (!quiz) remember({ id, previous: p.entries[id], when })
      if (n === 0) miss([...errors, index])
      if (compareWording && n > 0) points(score + 1)
      update(review(p, id, n, when))
    }
    type('')
    reveal(false)
    move(index + 1)
    window.scrollTo(0, 0)
  }
  function restore() {
    if (!undo) return
    update(undoReview(p, undo.id, undo.previous, undo.when))
    miss(errors.filter((i) => i !== index - 1))
    move(index - 1)
    remember(null)
    type('')
    reveal(true)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !card ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        document.querySelector('dialog[open]')
      )
        return
      if (!quiz && shown && /^[1-4]$/.test(e.key)) advance(+e.key - 1)
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault()
        if (!shown && !quiz) submit('')
        else if (shown && (!compareWording || correct)) advance(2)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const undoButton = undo && p.entries[undo.id]?.last === undo.when && (
    <button className="undo" onClick={restore}>
      <Undo2 size={16} /> Undo rating
    </button>
  )
  const targeted = !daily && focusMissed && missed.length > 0
  const total = targeted ? missed.length : groups.length
  const count = Math.min(size, total)
  const title = daily ? 'Daily review' : 'Practice'
  return (
    <div className="study">
      <div className="heading">
        <h1>{title}</h1>
        {card && (
          <button className="box" onClick={stop}>
            Pause
          </button>
        )}
      </div>
      {paused && (
        <dialog
          ref={dialog}
          className="replace-session"
          aria-labelledby="replace-title"
          aria-describedby="replace-description"
          onClose={() => setPending(null)}
        >
          <h2 id="replace-title">Start a new session?</h2>
          <p id="replace-description">
            This will replace {paused.mode} (question {paused.index + 1} of {paused.run.length}).
            Your completed answers still count.
          </p>
          <div>
            <button className="box" onClick={() => dialog.current?.close()}>
              Keep paused
            </button>
            <button
              className="primary"
              onClick={() => {
                dialog.current?.close()
                discard()
                pending?.()
              }}
            >
              Start new
            </button>
          </div>
        </dialog>
      )}
      {saveError && <p role="alert">Browser storage unavailable. Session recovery may not work.</p>}
      {(!run || !card) && <Goal p={p} />}
      {!run && paused && (
        <div className="panel resume">
          <div>
            <strong>Paused {paused.quiz ? 'exercise' : daily ? 'review' : 'flashcards'}</strong>
            <small>
              {paused.mode} · {paused.index + 1} of {paused.run.length}
            </small>
          </div>
          <button className="primary" onClick={resume}>
            Resume
          </button>
          <button onClick={discard}>Discard</button>
        </div>
      )}
      {!run && daily && recent.length > 0 && (
        <div className="panel resume">
          <div>
            <strong>{recent.length} missed on the last attempt</strong>
            <small>
              {recent
                .slice(0, 3)
                .map((w) => w.de)
                .join(' · ')}
              {recent.length > 3 ? ' …' : ''}
            </small>
            <small>Retry as flashcards now or wait for the scheduled review.</small>
          </div>
          <button className="box" onClick={() => requestStart(() => practiceMisses(recent))}>
            Retry now
          </button>
        </div>
      )}
      {!run && daily && !due.length ? (
        <div className="panel block center caught">
          <CalendarCheck size={36} />
          <h2>No scheduled reviews due</h2>
          <p>
            {next
              ? 'Next review · ' +
                new Date(next).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'Rate a flashcard or finish an exercise to schedule your first review.'}
          </p>
          <button className="primary" onClick={props.learn}>
            Learn new words
          </button>
        </div>
      ) : !run ? (
        <div className="panel block setup">
          {!daily && (
            <>
              {missed.length > 0 && (
                <button
                  className={'box missed-toggle ' + (focusMissed ? 'selected' : '')}
                  aria-pressed={focusMissed}
                  onClick={() => focus(!focusMissed)}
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
                          choose('')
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
                        collection(s === 'Phrases')
                        choose('')
                      }}
                      all={false}
                    />
                    <Select
                      label={quiz ? 'Exercise' : 'Practice mode'}
                      options={modes}
                      value={mode}
                      change={choose}
                      all={false}
                    />
                  </div>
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
                        <Select
                          label="Situation"
                          options={situations}
                          value={topic}
                          change={setTopic}
                        />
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
                        <Select
                          label="Word class"
                          value={kind}
                          options={classes}
                          change={category}
                        />
                        <Select
                          label="CEFR level"
                          value={level}
                          options={levels}
                          change={levelSet}
                        />
                      </>
                    )}
                  </div>
                  {converting && (
                    <p>
                      Rewrite the sentence using {mode === conversions[0] ? 'Sie' : 'du'}. Only
                      phrases with two distinct forms appear.
                    </p>
                  )}
                </>
              )}
            </>
          )}
          {daily && <p>{due.length} due · Oldest reviews first</p>}
          {total > 0 ? (
            <>
              <h3>Session length</h3>
              <div className="switch sizes" role="group" aria-label="Session length">
                {sizes.map((n) => (
                  <button key={n} aria-pressed={size === n} onClick={() => resize(n)}>
                    {n}
                  </button>
                ))}
              </div>
              <p>
                {count} of {total}{' '}
                {(targeted
                  ? 'missed item'
                  : daily
                    ? 'due item'
                    : sentences
                      ? 'eligible phrase'
                      : 'eligible word') + (total === 1 ? '' : 's')}
              </p>
              <button
                className="primary"
                onClick={() => requestStart(targeted ? () => practiceMisses(missed) : begin)}
              >
                Start{' '}
                {targeted ? 'missed practice' : quiz ? 'exercise' : daily ? 'review' : 'practice'}
              </button>
            </>
          ) : (
            <p role="status">No matching items. Try another mode or filter.</p>
          )}
        </div>
      ) : !card ? (
        <div className="panel block center">
          <h2>Session complete</h2>
          <p>{quiz ? score + ' of ' + run.length + ' correct' : run.length + ' reviewed'}</p>
          {errors.length > 0 && (
            <div className="results">
              <div className="scoreline">
                <span className="correct">{run.length - errors.length} correct</span>
                <span className="incorrect">{errors.length} missed</span>
              </div>
              {errors.map((i) => (
                <div key={i} className="missed-answer">
                  <b>
                    {run[i].prompt !== run[i].w.de &&
                      (run[i].solution ?? run[i].answer) !== run[i].w.de && (
                        <small>{run[i].w.de}</small>
                      )}
                    {run[i].prompt}
                  </b>
                  <span>{run[i].solution ?? run[i].answer}</span>
                </div>
              ))}
              <button className="primary" onClick={retry}>
                Retry {errors.length} missed
              </button>
              <small>Missed items are scheduled for review 10 minutes after each attempt.</small>
            </div>
          )}
          {undoButton}
          <button className="box back" onClick={reset}>
            Back to {title.toLowerCase()}
          </button>
        </div>
      ) : (
        <div key={index} className="session">
          <div className="panel block center">
            <div className="between">
              {index + 1} / {run.length} · {'level' in card.w ? card.w.level : 'Phrase'}
              {undoButton}
              <Favorite {...controls(props, card.w)} />
            </div>
            <progress aria-label="Current question" value={index + 1} max={run.length} />
            <p>{card.label}</p>
            <h2>
              {card.prompt}{' '}
              {((!quiz && mode === decks[0]) || card.prompt === card.speak || converting) && (
                <Sound value={converting ? card.prompt : card.speak} />
              )}
            </h2>
            {!shown ? (
              quiz ? (
                card.choices.length ? (
                  <div className="choices">
                    {card.choices.map((x) => (
                      <button key={x} className="box" onClick={() => submit(x)}>
                        {x}
                      </button>
                    ))}
                  </div>
                ) : (
                  <form
                    ref={answerForm}
                    onSubmit={(e) => {
                      e.preventDefault()
                      submit(answer)
                    }}
                  >
                    <input
                      autoFocus
                      required
                      aria-label="Your answer"
                      enterKeyHint="done"
                      autoCorrect="off"
                      lang={mode === decks[0] ? 'en' : 'de'}
                      spellCheck={false}
                      placeholder="Your answer"
                      autoComplete="off"
                      value={answer}
                      onChange={(e) => type(e.target.value)}
                    />
                    <button className="primary" disabled={!answer.trim()}>
                      Check answer
                    </button>
                  </form>
                )
              ) : (
                <button className="primary" onClick={() => submit('')}>
                  Reveal answer
                </button>
              )
            ) : (
              <div aria-live="polite">
                {quiz ? (
                  <Feedback
                    card={card}
                    answer={answer}
                    correct={!!correct}
                    compare={compareWording && !correct}
                    english={mode === decks[0]}
                  />
                ) : (
                  <h3>
                    {card.solution ?? card.answer}{' '}
                    <Sound
                      value={mode === decks[0] ? card.answer : card.speak}
                      lang={mode === decks[0] ? 'en' : 'de'}
                    />
                  </h3>
                )}
                {card.explain && <p>{card.explain}</p>}
                {!quiz && 'phrase' in card.w && card.w.phrase && (
                  <p>
                    {card.w.phrase} <Sound value={card.w.phrase.split(' = ')[0]} />
                  </p>
                )}
                {quiz &&
                  (compareWording && !correct ? (
                    <div className="choices">
                      <button className="box" onClick={() => advance(0)}>
                        Needs work
                      </button>
                      <button className="primary" onClick={() => advance(2)}>
                        My answer is equivalent
                      </button>
                    </div>
                  ) : (
                    <button autoFocus className="primary" onClick={() => advance(2)}>
                      Continue
                    </button>
                  ))}
              </div>
            )}
            {!quiz && <p className="wide">Space to reveal or rate Good · 1–4 to rate</p>}
          </div>
          {!quiz && shown && (
            <div className="rating-bar">
              {ratings.map((r, i) => (
                <button key={r} className="box" onClick={() => advance(i)}>
                  <span>
                    <span className="wide">{i + 1} · </span>
                    {r}
                  </span>
                  <small>{delayLabel(intervalDays(p.entries[card.w.rank] ?? blank, i))}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
