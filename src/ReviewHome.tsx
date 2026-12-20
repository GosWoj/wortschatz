import { ChevronRight } from 'lucide-react'
import { focuses, recommended, reviewPools, upcoming, type Focus } from './adaptive.ts'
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
  const pending = pools['Previous mistakes']
  const items = recommended(due, pending)
  const week = upcoming(p)
  const count = Math.min(size, items.length)
  const available = Object.values(pools).some((group) => group.length)
  const extra = items.length - due.length
  return (
    <div className="review-home">
      <section className="panel review-overview">
        {count ? (
          <>
            <h2>{due.length ? 'Today’s review' : 'Review your mistakes'}</h2>
            <p>
              {due.length} due
              {extra > 0 && ' · ' + extra + ' recent ' + (extra === 1 ? 'mistake' : 'mistakes')} ·
              About {Math.ceil(count / 4)} min
            </p>
            <button
              className="primary"
              aria-label="Start review"
              onClick={() => begin(items, 'Due now')}
            >
              Start review · {count}
            </button>
          </>
        ) : (
          <>
            <h2>No scheduled reviews due</h2>
            {next > 0 && (
              <small>
                Next review ·{' '}
                {new Date(next).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </small>
            )}
            <button className="box" onClick={learn}>
              Learn new words
            </button>
          </>
        )}
        {available && (
          <details className="review-size">
            <summary>Session settings · Up to {size} items</summary>
            <div className="switch sizes" role="group" aria-label="Session length">
              {sizes.map((n) => (
                <button key={n} aria-pressed={size === n} onClick={() => resize(n)}>
                  {n}
                </button>
              ))}
            </div>
          </details>
        )}
      </section>
      <section className="panel focus-list">
        <h3>Focus on</h3>
        <small>
          {available
            ? 'Includes items due later. Groups can overlap.'
            : 'Practise a word or phrase to unlock focused review.'}
        </small>
        {focuses.slice(1).map((f) => (
          <button
            key={f}
            onClick={() => begin(pools[f], f)}
            disabled={!pools[f].length}
            aria-label={f + ' · ' + pools[f].length}
          >
            <span>{f}</span>
            <b>{pools[f].length}</b>
            <ChevronRight size={17} aria-hidden />
          </button>
        ))}
      </section>
      <details className="panel forecast">
        <summary>Upcoming reviews · Next 7 days</summary>
        <div>
          {week.map(({ time, count }) => (
            <div key={time} title={new Date(time).toLocaleDateString()}>
              <span>{new Date(time).toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      </details>
    </div>
  )
}
