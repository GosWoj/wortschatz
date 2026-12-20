import { results } from './adaptive.ts'
import type { Card } from './practice.ts'

export function Summary({
  run,
  errors,
  hard,
  quiz,
  daily,
  retry,
  next,
}: {
  run: Card[]
  errors: number[]
  hard: number[]
  quiz: boolean
  daily: boolean
  retry: (cards: Card[]) => void
  next: number
}) {
  const { total, correct, accuracy, difficult, recovered, pending, finalAccuracy } = results(
    run,
    errors,
    hard,
  )
  const repeated = run.length > total
  const skills = [...new Set(pending.map((i) => run[i].mode ?? run[i].label))]
  return (
    <div className="results">
      <h2>Session complete</h2>
      <p>{quiz && !daily ? correct + ' of ' + total + ' correct' : total + ' reviewed'}</p>
      <div className="scores">
        <div>
          First attempt<strong className="accuracy">{accuracy}%</strong>
        </div>
        {repeated && (
          <div>
            After retries<strong className="accuracy">{finalAccuracy}%</strong>
          </div>
        )}
      </div>
      {!quiz && <small>Hard counts as remembered for accuracy.</small>}
      <div className="breakdown">
        <span>
          {total - difficult.length} {quiz ? 'correct' : 'remembered'}
        </span>
        <span>{recovered.length} recovered</span>
        <span>{pending.length} still difficult</span>
      </div>
      {repeated && (
        <p>
          {recovered.length} of {difficult.length} improved on the second try
        </p>
      )}
      {next > 0 && (
        <small>
          Next review ·{' '}
          {new Date(next).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
        </small>
      )}
      {!!pending.length && (
        <>
          <h3>Needs work</h3>
          <p>{skills.join(' · ')}</p>
          <button className="primary" onClick={() => retry(pending.map((i) => run[i]))}>
            Retry {pending.length} {quiz ? 'missed' : 'difficult'}
          </button>
        </>
      )}
      {[pending, recovered].map(
        (group, j) =>
          group.length > 0 && (
            <details key={j} className="recap" open={!j}>
              <summary>
                {j ? 'Recovered' : 'Still difficult'} · {group.length}
              </summary>
              {group.map((i) => {
                const c = run[i]
                return (
                  <div key={i} className="missed-answer">
                    <b>
                      {c.prompt || c.speak}
                      <small>{c.label}</small>
                    </b>
                    <span>{c.solution ?? c.answer}</span>
                  </div>
                )
              })}
            </details>
          ),
      )}
    </div>
  )
}
