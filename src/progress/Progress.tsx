import { Goal } from './Goal.tsx'
import { useState } from 'react'
import {
  missedItems,
  phrases,
  words,
  levels,
  classes,
  dateKey,
  parseBackup,
  statuses,
} from '../model.ts'
import type { Props } from '../shared/shared.tsx'
export function Dashboard({
  p,
  update,
  due,
  show,
  restoreProgress,
}: { due: number; show: (rank: number) => void; restoreProgress: Props['update'] } & Props) {
  const [msg, message] = useState('')
  const entries = Object.values(p.entries)
  const studied = words.filter((w) => {
    const e = p.entries[w.rank]
    return e && (e.reviews || e.status !== statuses[0])
  })
  const total = entries.reduce((a, e) => a + e.reviews, 0)
  const correct = entries.reduce((a, e) => a + e.correct, 0)
  const missed = missedItems(p).slice(0, 10)
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: 'application/json' }))
    a.download = 'wortschatz-' + dateKey(Date.now()) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  async function restore(file: File) {
    try {
      const imported = parseBackup(await file.text())
      if (confirm('Replace all progress and favorites on this device with this backup?')) {
        restoreProgress(imported)
        message('Backup imported.')
      }
    } catch {
      message('Invalid backup. No changes made.')
    }
  }
  return (
    <>
      <div className="heading">
        <h1>Progress</h1>
      </div>
      <Goal p={p} change={(target) => update({ ...p, target })} />
      <div className="stats">
        {Object.entries({
          'Words studied': studied.length,
          'Phrases studied': phrases.filter((w) => {
            const e = p.entries[w.rank]
            return e && (e.reviews || e.status !== statuses[0])
          }).length,
          Mastered: entries.filter((e) => e.status === statuses[2]).length,
          Learning: entries.filter((e) => e.status === statuses[1]).length,
          Accuracy: total ? Math.round((correct / total) * 100) + '%' : '—',
          'Due for review': due,
        }).map(([name, value]) => (
          <div key={name} className="panel">
            {name}
            <h2>{value}</h2>
          </div>
        ))}
      </div>
      <div className="dashboard">
        {(['level', 'kind'] as const).map((field) => (
          <div className="panel block" key={field}>
            <h3>Studied by {field === 'level' ? 'CEFR level' : 'word class'}</h3>
            {(field === 'level' ? levels : classes).map((k) => {
              const all = words.filter((w) => w[field].includes(k)).length,
                n = studied.filter((w) => w[field].includes(k)).length
              return (
                <div key={k}>
                  <div className="between">
                    {k}
                    <span>
                      {n} / {all}
                    </span>
                  </div>
                  <progress max={all} value={n} />
                </div>
              )
            })}
          </div>
        ))}
        <div className="panel block">
          <h3>Daily activity</h3>
          {Array.from({ length: 7 }, (_, i) => {
            const d = new Date()
            d.setDate(d.getDate() - i)
            return (
              <p className="between" key={i}>
                {d.toLocaleDateString(undefined, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })}
                <span>{p.activity[dateKey(+d)] ?? 0} reviews</span>
              </p>
            )
          })}
        </div>
        <div className="panel block">
          <h3>Frequently missed</h3>
          {missed.length > 0 && (
            <a className="box" href="#missed">
              Practice missed items
            </a>
          )}
          {missed.length
            ? missed.map((w) => (
                <button key={w.rank} className="between" onClick={() => show(w.rank)}>
                  {w.de}
                  <span>{p.entries[w.rank].incorrect} missed</span>
                </button>
              ))
            : 'No missed words yet.'}
        </div>
      </div>
      <div className="panel block">
        <h3>Transfer progress</h3>
        <p>
          This browser stores progress locally. Devices don’t sync automatically. Export a backup
          before clearing browser data.
        </p>
        <div className="choices">
          <button className="box" onClick={download}>
            Export JSON
          </button>
          <label className="box upload">
            Import JSON
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void restore(f)
                e.target.value = ''
              }}
            />
          </label>
        </div>
        <p role="status">{msg}</p>
      </div>
    </>
  )
}
