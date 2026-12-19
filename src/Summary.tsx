import { results } from './adaptive.ts'
import type { Card } from './practice.ts'

export function Summary({
  run,
  errors,
  hard,
  quiz,
  daily,
  retry,
}: {
  run: Card[]
  errors: number[]
  hard: number[]
  quiz: boolean
  daily: boolean
  retry: (cards: Card[]) => void
}) {
  const { total, correct, accuracy, difficult, recovered, pending } = results(run, errors, hard)
  return (
    <div className="results">
      <h2>Session complete</h2>
      <strong className="accuracy">{accuracy}%</strong>
      <p>{quiz && !daily ? correct + ' of ' + total + ' correct' : total + ' reviewed'}</p>
      <small>{quiz ? 'First try accuracy' : 'First try recall · Hard counts as remembered'}</small>
      <div className="scoreline">
        <span className="correct">
          {correct} {quiz ? 'correct' : 'remembered'}
        </span>
        <span className="incorrect">{total - correct} missed</span>
      </div>
      {!!difficult.length && (
        <>
          <h3>Difficult items</h3>
          {run.length > total && (
            <p>
              {recovered.length} of {difficult.length} improved on the second try
            </p>
          )}
          {difficult.map((i) => {
            const c = run[i]
            const done = recovered.includes(i)
            return (
              <div key={i} className="missed-answer">
                <b>
                  {c.prompt}
                  <small>{done ? 'Recovered' : hard.includes(i) ? 'Hard' : 'Missed'}</small>
                </b>
                <span>{c.solution ?? c.answer}</span>
              </div>
            )
          })}
          {!!pending.length && (
            <button className="primary" onClick={() => retry(pending.map((i) => run[i]))}>
              Retry {pending.length} {quiz ? 'missed' : 'difficult'}
            </button>
          )}
        </>
      )}
    </div>
  )
}
