import { useState, useEffect, useMemo } from 'react'
import { classes, levels, ratings, review, type Word } from './model.ts'
import { decks, quizzes, questions, shuffle, accepts, type Card } from './practice.ts'
import { Sound, Select, Favorite, controls, type Props } from './shared.tsx'
export function Study(props: Props & { title: string; source: Word[]; clear?: () => void }) {
  const { title, source, p, update } = props
  const quiz = title === 'Exercises',
    daily = title === 'Daily review'
  const modes = quiz ? quizzes : decks
  const preference = 'wort-mode-' + title
  const [mode, choose] = useState(() => {
    try {
      const saved = localStorage.getItem(preference)
      if (saved && modes.includes(saved)) return saved
    } catch {
      /* Storage is optional. */
    }
    return modes[0]
  })
  const [kind, category] = useState(''),
    [level, levelSet] = useState('')
  const [run, start] = useState<Card[] | null>(null)
  const [index, move] = useState(0),
    [answer, type] = useState(''),
    [shown, reveal] = useState(false),
    [score, points] = useState(0)
  const options = useMemo(
    () =>
      source
        .filter((w) => (!kind || w.kind.includes(kind)) && (!level || level === w.level))
        .map((w) => questions(w, mode))
        .filter((group) => group.length),
    [source, mode, kind, level],
  )
  const card = run?.[index]
  const correct = card && accepts(card, answer)
  function begin() {
    try {
      localStorage.setItem(preference, mode)
    } catch {
      /* Keep this session in memory. */
    }
    start(
      (daily ? options : shuffle(options).slice(0, 20)).map((group) => {
        const q = shuffle(group)[0]
        return { ...q, choices: shuffle(q.choices) }
      }),
    )
    move(0)
    points(0)
    type('')
    reveal(false)
  }
  function submit(value: string) {
    if (shown || !card) return
    type(value)
    reveal(true)
    if (quiz) {
      const ok = accepts(card, value)
      update(review(p, card.w.rank, ok ? 2 : 0))
      if (ok) points(score + 1)
    }
  }
  function advance(n: number) {
    if (!card || !shown) return
    if (!quiz) update(review(p, card.w.rank, n))
    type('')
    reveal(false)
    move(index + 1)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !card ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement
      )
        return
      if (!quiz && shown && /^[1-4]$/.test(e.key)) advance(+e.key - 1)
      if (e.target instanceof HTMLButtonElement) return
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault()
        if (!shown && !quiz) submit('')
        else if (shown) advance(2)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <div className="study">
      <div className="heading">
        <h1>{title}</h1>
        {run && (
          <button className="box" onClick={() => start(null)}>
            End session
          </button>
        )}
      </div>
      {!run ? (
        <div className="panel block">
          {props.clear && (
            <p>
              Using {source.length} words from Vocabulary.{' '}
              <button onClick={props.clear}>Use full vocabulary</button>
            </p>
          )}
          {daily && (
            <p>
              {source.length
                ? 'Due words appear in order of review date.'
                : 'Nothing due yet. Rate flashcards or complete exercises to schedule reviews.'}
            </p>
          )}
          {!daily && (
            <Select
              label={quiz ? 'Exercise' : 'Practice mode'}
              options={modes}
              value={mode}
              change={choose}
              all={false}
            />
          )}
          <div className="fields">
            <Select label="Word class" value={kind} options={classes} change={category} />
            <Select label="CEFR level" value={level} options={levels} change={levelSet} />
          </div>
          <p>
            {options.length} eligible words
            {!daily && options.length > 20 ? ' · 20 per session' : ''}
          </p>
          <button className="primary" disabled={!options.length} onClick={begin}>
            Start {quiz ? 'exercise' : daily ? 'review' : 'practice'}
          </button>
          {!options.length && (
            <p>
              {daily && !source.length ? (
                <a href="#flashcards">Study flashcards</a>
              ) : (
                'Try another level or word class.'
              )}
            </p>
          )}
        </div>
      ) : !card ? (
        <div className="panel block center">
          <h2>Session complete</h2>
          <p>{quiz ? score + ' of ' + run.length + ' correct' : run.length + ' words reviewed'}</p>
          <button className="primary" onClick={() => start(null)}>
            Back to {title.toLowerCase()}
          </button>
        </div>
      ) : (
        <div key={index} className="panel block center">
          <div className="between">
            {index + 1} / {run.length} · {card.w.level}
            <Favorite {...controls(props, card.w)} />
          </div>
          <progress value={index + Number(shown)} max={run.length} />
          <p>{card.label}</p>
          <h2>
            {card.prompt}{' '}
            {((!quiz && mode === decks[0]) || card.prompt === card.speak) && (
              <Sound value={card.speak} />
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
                  onSubmit={(e) => {
                    e.preventDefault()
                    submit(answer)
                  }}
                >
                  <input
                    autoFocus
                    required
                    aria-label="Your answer"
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
              {quiz && <strong>{correct ? 'Correct!' : 'You answered “' + answer + '”'}</strong>}
              <h3>
                {card.answer} <Sound value={card.speak} />
              </h3>
              <p>{card.explain}</p>
              {!quiz && card.w.phrase && (
                <p>
                  {card.w.phrase} <Sound value={card.w.phrase.split(' = ')[0]} />
                </p>
              )}
              {quiz ? (
                <button autoFocus className="primary" onClick={() => advance(2)}>
                  Continue
                </button>
              ) : (
                <div className="choices">
                  {ratings.map((r, i) => (
                    <button key={r} className="box" onClick={() => advance(i)}>
                      {i + 1} · {r}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!quiz && <p className="wide">Space to reveal or rate Good · 1–4 to rate</p>}
        </div>
      )}
    </div>
  )
}
