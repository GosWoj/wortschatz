import { useEffect, useState } from 'react'
import { Target } from 'lucide-react'
import { dateKey, type Progress } from '../model.ts'

export function Goal({ p, change }: { p: Progress; change?: (target: number) => void }) {
  const [editing, edit] = useState(false)
  const target = p.target ?? 20
  const [value, set] = useState(String(target))
  const [today, day] = useState(() => dateKey(Date.now()))
  useEffect(() => {
    const tick = () => day(dateKey(Date.now()))
    const timer = setInterval(tick, 10000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  const done = p.activity[today] ?? 0
  return (
    <div className="panel goal">
      <div className="between">
        <strong>
          <Target size={17} /> {done >= target ? 'Daily goal reached' : 'Today’s goal'}
        </strong>
        <span>
          {done} / {target} answers
        </span>
      </div>
      <progress value={Math.min(done, target)} max={target} />
      {change && (
        <>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (Number.isInteger(+value) && +value > 0 && +value <= 1000) {
                  change(+value)
                  edit(false)
                }
              }}
            >
              <label>
                Answers per day{' '}
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="1000"
                  required
                  value={value}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
              <button className="primary">Save goal</button>
              <button type="button" onClick={() => edit(false)}>
                Cancel
              </button>
            </form>
          ) : (
            <div className="between">
              <small>Retries count. Resets at local midnight.</small>
              <button
                onClick={() => {
                  set(String(target))
                  edit(true)
                }}
              >
                Edit goal
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
