import { exercise } from './modes.ts'
import { dimension, sameSkill } from '../progress/identity.ts'
import { useEffect } from 'react'
import { listening, dictation } from './drills.ts'
import { review, type Rating } from '../model.ts'
import { accepts, translations, conversions, type Card } from './practice.ts'
import { Sound, Favorite, controls, type Props } from '../shared/shared.tsx'
import { useAnswerViewport } from './useAnswerViewport.ts'
import { Feedback } from './Feedback.tsx'
import { Hint, Flashcard } from './Flashcard'
import type { Round, Action } from './useSession'
import { RatingBar } from './RatingBar'
type QuestionProps = Props & {
  card: Card
  run: Card[]
  session: Round
  dispatch: (action: Action) => void
  quiz: boolean
  mode: string
  daily: boolean
}
export function Question(props: QuestionProps) {
  const { card, run, session, dispatch, quiz, mode, daily, p, update } = props
  const { index, shown, answer } = session
  const answerForm = useAnswerViewport()
  const task = card.mode ?? mode
  const secondChance = daily && card.retryOf !== undefined
  const firstCount = run.filter((c) => c.retryOf === undefined).length
  const originalsSeen = run.slice(0, index + 1).filter((c) => c.retryOf === undefined).length
  const current = secondChance ? index - firstCount + 1 : originalsSeen
  const roundLength = secondChance ? run.length - firstCount : firstCount
  const converting = quiz && conversions.includes(task)
  const compareWording = converting || (quiz && (translations.includes(task) || task === listening))
  const correct = accepts(card, answer)
  const audio = task === dictation || task === listening
  const skipped = shown && !answer && quiz
  // Grade a different grammatical person on its own merits. Reworded
  // prompts for the same answer retain the original skill.
  const origin = card.retryOf !== undefined && !card.person ? run[card.retryOf] : card
  const skill = {
    ...dimension(origin ?? {}),
    mode: task,
    prompt: origin?.prompt ?? '',
    label: origin?.label,
  }
  const misses = p.entries[card.w.rank]?.skills?.find((s) => sameSkill(s, skill))?.misses ?? 0

  // Translations wait for the learner to confirm equivalent wording.
  // Multiple choice and exact drills are graded once, at submission.
  const selfRated = !quiz || compareWording
  function submit(value: string) {
    if (shown) return
    const wrong = !selfRated && !accepts(card, value)
    if (!selfRated) update(review(p, card.w.rank, wrong ? 0 : 2, Date.now(), skill))
    dispatch({ type: 'submit', answer: value, wrong })
  }
  function advance(rating: Rating) {
    if (!shown) return
    if (selfRated) update(review(p, card.w.rank, rating, Date.now(), skill))
    dispatch({ type: 'advance', rating, selfRated, daily, quiz })
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        document.querySelector('dialog[open]')
      )
        return
      if (!quiz && shown && /^[1-3]$/.test(e.key))
        advance(e.key === '1' ? 0 : e.key === '2' ? 1 : 2)
      if (e.target instanceof HTMLElement && e.target.closest('summary')) return
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault()
        if (!quiz) dispatch({ type: 'flip' })
        else if (shown && (!compareWording || correct || skipped)) advance(skipped ? 0 : 2)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <div key={index} className="session">
      <div className="panel block center">
        <div className="between">
          {current} / {roundLength} · {'level' in card.w ? card.w.level : 'Phrase'}
          <Favorite {...controls(props, card.w)} />
        </div>
        <progress aria-label="Current question" value={current} max={roundLength} />
        {secondChance && <div className="retry-label">Second chance</div>}
        {!quiz && run.length > firstCount && (
          <small className="repeat-progress">
            Extra practice · {index + 1 - originalsSeen} / {run.length - firstCount}
          </small>
        )}
        {!quiz ? (
          <Flashcard
            card={card}
            english={task === exercise.toEnglish || task === listening}
            shown={shown}
            flip={() => dispatch({ type: 'flip' })}
          />
        ) : (
          <>
            <p>{card.label}</p>
            {audio ? (
              <Sound value={card.speak} listen />
            ) : (
              <h2>
                {card.prompt}{' '}
                {(card.prompt === card.speak || converting) && <Sound value={card.prompt} />}
              </h2>
            )}
            {card.cue && <p>{card.cue}</p>}
            {daily && !shown && <Hint card={card} misses={misses} />}
            {!shown && daily && (
              <button className="skip" onClick={() => submit('')}>
                I don’t know
              </button>
            )}
            {!shown ? (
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
                    lang={task === exercise.toEnglish || task === listening ? 'en' : 'de'}
                    spellCheck={false}
                    placeholder="Your answer"
                    autoComplete="off"
                    value={answer}
                    onChange={(e) => dispatch({ type: 'draft', answer: e.target.value })}
                  />
                  <button className="primary" disabled={!answer.trim()}>
                    Check answer
                  </button>
                </form>
              )
            ) : (
              <div aria-live="polite">
                <Feedback
                  card={card}
                  answer={answer}
                  correct={!!correct}
                  compare={compareWording && !correct && !skipped}
                  english={task === exercise.toEnglish || task === listening}
                />
                {card.explain && <p>{card.explain}</p>}
                {compareWording && !correct && !skipped ? (
                  <div className="choices">
                    <button className="box" onClick={() => advance(0)}>
                      Needs work
                    </button>
                    <button className="primary" onClick={() => advance(2)}>
                      My answer is equivalent
                    </button>
                  </div>
                ) : (
                  <button autoFocus className="primary" onClick={() => advance(skipped ? 0 : 2)}>
                    Continue
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {!quiz && <small className="wide">Space to flip · 1–3 to rate the answer</small>}
      </div>
      {!quiz && shown && <RatingBar card={card} p={p} advance={advance} />}
    </div>
  )
}
