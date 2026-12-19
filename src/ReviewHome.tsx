import { CalendarCheck, ChevronRight } from 'lucide-react'
import { focuses, reviewPools, upcoming, type Focus } from './adaptive.ts'
import type { Item, Progress } from './model.ts'

export function ReviewHome({
  p,
  due,
  next,
  learn,
  begin,
  size,
  resize,
  sizes,
}: {
  p: Progress
  due: Item[]
  next: number
  learn: () => void
  begin: (items: Item[], focus: Focus) => void
  size: number
  resize: (n: number) => void
  sizes: number[]
}) {
  const pools = reviewPools(p, due)
  const available = Object.values(pools).some((items) => items.length > 0)
  const pending = pools['Previous mistakes']
  const week = upcoming(p)
  const count = Math.min(size, due.length)
  return (
    <div className="review-home">
      <section className="panel review-overview">
        <CalendarCheck size={26} aria-hidden />
        {count ? (
          <>
            <h2>{due.length} due today</h2>
            <p>
              {count} {count === 1 ? 'question' : 'questions'} · About {Math.ceil(count / 4)} min
            </p>
            <button className="primary" onClick={() => begin(due, 'Due now')}>
              Start review
            </button>
          </>
        ) : (
          <>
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
            <button className="primary" onClick={learn}>
              Learn new words
            </button>
          </>
        )}
      </section>
      {available && (
        <div className="between review-size">
          <strong>Session length</strong>
          <div className="switch sizes" role="group" aria-label="Session length">
            {sizes.map((n) => (
              <button key={n} aria-pressed={size === n} onClick={() => resize(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
      <section className="panel focus-list">
        <h3>Focus on</h3>
        <small>
          {available
            ? `Review up to ${size} items, including ones due later. Groups can overlap.`
            : 'Practice a word or phrase to unlock focused review.'}
        </small>
        {focuses.slice(1).map((f) => {
          const items = pools[f]
          return (
            <button
              key={f}
              onClick={() => begin(items, f)}
              disabled={!items.length}
              aria-label={f + ' · ' + items.length}
            >
              <span>
                {f}
                {f === 'Previous mistakes' && pending.length > 0 && (
                  <small>
                    {pending
                      .slice(0, 3)
                      .map((w) => w.de)
                      .join(' · ')}
                  </small>
                )}
              </span>
              <b>{items.length}</b>
              <ChevronRight size={17} aria-hidden />
            </button>
          )
        })}
      </section>
      <section className="panel forecast">
        <h3>Upcoming reviews</h3>
        <div>
          {week.map(({ time, count }) => (
            <div key={time} title={new Date(time).toLocaleDateString()}>
              <span>{new Date(time).toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
