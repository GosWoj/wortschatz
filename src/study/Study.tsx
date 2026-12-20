import { sizes } from './SessionLength'
import { exercise } from './modes.ts'
import { useState } from 'react'
import { listening, gaps, conjugations } from './drills.ts'
import { type Item } from '../model.ts'
import {
  decks,
  mixed,
  quizzes,
  shuffle,
  phraseCards,
  translations,
  conversions,
  type Card,
} from './practice.ts'
import { type Props } from '../shared/shared.tsx'
import { Goal } from '../progress/Goal.tsx'
import { cardsFor, reviewCard, type Focus } from './adaptive.ts'
import { ReviewHome } from './ReviewHome'
import { Summary } from './Summary'
import { PracticeSetup } from './PracticeSetup'
import { Question } from './Question'
import { useSession } from './useSession'
import { ReplaceSessionDialog } from './ReplaceSessionDialog'
export type Selection = { phrases: boolean; items: Item[]; register?: string; newOnly?: boolean }
type StudyProps = Props & {
  daily: boolean
  due: Item[]
  next: number
  scope: Selection | null
  learn: () => void
}

export function Study(props: StudyProps) {
  const { daily, scope, p, due, next } = props
  const [quiz, setQuiz] = useState(!daily && location.hash === '#exercises')
  const [sentences, setSentences] = useState(scope?.phrases ?? false)
  const modes = sentences
    ? quiz
      ? [...conversions, ...translations]
      : [...translations, mixed, listening]
    : quiz
      ? [...quizzes, conjugations]
      : [...decks, mixed, listening, gaps]
  const pref = 'wort-mode-' + (sentences ? 'phrases-' : '') + (quiz ? 'Exercises' : 'Flashcards')
  const [chosen, setMode] = useState(() => {
    if (scope) return modes[0]
    try {
      return localStorage.getItem(pref) ?? ''
    } catch {
      return ''
    }
  })
  const mode = daily ? chosen || 'Due now' : modes.includes(chosen) ? chosen : modes[0]
  const [size, setSize] = useState(() => {
    try {
      const n = Number(localStorage.getItem('wort-size'))
      return sizes.includes(n) ? n : 20
    } catch {
      return 20
    }
  })

  const {
    paused,
    saveError,
    resume,
    stop,
    discard,
    pending,
    dialog,
    requestStart,
    session,
    dispatch,
  } = useSession({ daily, quiz, sentences, mode }, (saved) => {
    setQuiz(saved.quiz)
    setSentences(saved.sentences)
    setMode(saved.mode)
  })
  const { run, index, errors, hard } = session
  const card = run?.[index]
  function reset() {
    dispatch({ type: 'reset' })
  }
  function start(cards: Card[]) {
    dispatch({ type: 'start', cards })
    window.scrollTo(0, 0)
  }
  function practiceMisses(items: Item[]) {
    setQuiz(false)
    setSentences(false)
    setMode(exercise.toEnglish)
    start(
      items
        .slice(0, size)
        .map((w) =>
          'german' in w
            ? phraseCards(w, exercise.toEnglish, 'Both')[0]
            : cardsFor(w, exercise.toEnglish)[0],
        ),
    )
  }
  function beginReview(items: Item[], objective: Focus) {
    requestStart(() => {
      setQuiz(true)
      setMode(objective)
      start(
        items.slice(0, size).map((w, i) => {
          const c = reviewCard(w, p.entries[w.rank], objective, i)
          return { ...c, choices: shuffle(c.choices) }
        }),
      )
    })
  }
  function retry(cards: Card[]) {
    start(cards.map((c) => ({ ...c, choices: shuffle(c.choices) })))
  }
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
        <ReplaceSessionDialog
          paused={paused}
          dialog={dialog}
          onClose={pending.clear}
          replace={() => {
            discard()
            pending.action?.()
          }}
        />
      )}
      {saveError && <p role="alert">Browser storage unavailable. Session recovery may not work.</p>}
      {(!run || !card) && <Goal p={p} />}
      {!run && paused && (
        <div className="panel resume">
          <div>
            <strong>Paused {daily ? 'review' : paused.quiz ? 'exercise' : 'flashcards'}</strong>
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
      {!run && daily ? (
        <ReviewHome
          p={p}
          due={due}
          next={next}
          learn={props.learn}
          begin={beginReview}

          size={size}
          resize={setSize}
        />
      ) : !run ? (
        <PracticeSetup
          {...{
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
          }}
        />
      ) : !card ? (
        <div className="panel block center">
          <Summary
            next={next}
            run={run}
            errors={errors}
            hard={hard}
            quiz={quiz}
            daily={daily}
            retry={retry}
          />
          <button className="box back" onClick={reset}>
            Back to {title.toLowerCase()}
          </button>
        </div>
      ) : (
        <Question key={index} {...props} {...{ card, run, session, dispatch, quiz, mode }} />
      )}
    </div>
  )
}
