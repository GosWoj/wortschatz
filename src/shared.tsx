import { useState } from 'react'
import { Volume2, Star } from 'lucide-react'
import { blank, statuses, mark, type Word, type Progress, type Entry } from './model.ts'
import { persons, tenses } from './practice.ts'
export type Props = { p: Progress; update: (p: Progress) => void }
export function Sound({ value }: { value: string }) {
  const [warning, set] = useState(false)
  function play() {
    const engine = window.speechSynthesis
    const voice = engine?.getVoices().find((v) => /^de[-_]/i.test(v.lang) || v.lang === 'de')
    if (!voice) return set(true)
    set(false)
    engine.cancel()
    const u = new SpeechSynthesisUtterance(value)
    u.lang = voice.lang
    u.voice = voice
    u.rate = 0.9
    u.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error)) set(true)
    }
    engine.speak(u)
  }
  return (
    <>
      <button className="sound icon" aria-label={'Pronounce ' + value} onClick={play}>
        <Volume2 size={17} />
      </button>
      {warning && (
        <button role="alert" className="notice" onClick={() => set(false)}>
          German audio unavailable. Check your device’s German voices. ×
        </button>
      )}
    </>
  )
}
export function Select({
  label,
  options,
  value,
  change,
  all = true,
}: {
  label: string
  options: string[]
  value: string
  change: (v: string) => void
  all?: boolean
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {all && <option value="">All</option>}
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  )
}
export function Status({ entry, edit }: { entry: Entry; edit: (e: Entry) => void }) {
  return (
    <label className={'status s' + statuses.indexOf(entry.status)}>
      <i />
      {entry.status}
      <select
        aria-label="Learning status"
        value={entry.status}
        onChange={(e) => edit(mark(entry, e.target.value))}
      >
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  )
}
export function Favorite({ entry, edit }: { entry: Entry; edit: (e: Entry) => void }) {
  return (
    <button
      aria-pressed={entry.favorite}
      aria-label="Favorite"
      className="icon star"
      onClick={() => edit({ ...entry, favorite: !entry.favorite })}
    >
      <Star size={19} fill={entry.favorite ? 'currentColor' : 'none'} />
    </button>
  )
}
export function controls({ p, update }: Props, w: Word) {
  return {
    entry: p.entries[w.rank] ?? blank,
    edit: (e: Entry) => update({ ...p, entries: { ...p.entries, [w.rank]: e } }),
  }
}
export function Details({ w, e, translated }: { w: Word; e: Entry; translated: boolean }) {
  const c = w.comparison
  return (
    <div className="details">
      <strong>
        {w.kind} · {w.level} (estimated) · {w.topic}
      </strong>
      {w.article && (
        <p>
          Article · {w.article}　
          {w.article === 'die (plural)'
            ? 'Plural only'
            : 'Singular · ' +
              w.de
                .split(' / ')
                .filter((x) => /^(der|die|das) /.test(x))
                .join(' / ') +
              '　Plural · ' +
              w.plural}
        </p>
      )}
      {translated && w.note && <p>{w.note}</p>}
      {w.phrase && (
        <p>
          {translated ? w.phrase : w.phrase.split(' = ')[0]}{' '}
          <Sound value={w.phrase.split(' = ')[0]} />
        </p>
      )}
      {c && (
        <p>
          {c.positive}
          {translated && ' · ' + c.en} {c.comparative && ' · ' + c.comparative}{' '}
          {c.superlative && ' · ' + c.superlative} {translated && c.note}
        </p>
      )}
      {w.verbs.map((v) => (
        <section key={v.verb}>
          <h3>
            {v.verb} <Sound value={v.verb} />
            {translated && ' · ' + v.en}
          </h3>
          {v.kind} · {translated ? v.pattern : v.pattern.replace(/\s*\([^)]*\)/g, '')}
          <div className="forms">
            {v.forms.map((f, i) => (
              <div key={i}>
                {persons[i]} <b>{f}</b>
              </div>
            ))}
          </div>
          {v.lines.map((s, i) => (
            <div key={i}>
              <b>{tenses[i]}</b>　<span lang="de">{s}</span> <Sound value={s} />
            </div>
          ))}
        </section>
      ))}
      {e.reviews > 0 && (
        <p>
          {e.correct} correct · {e.incorrect} missed · Last reviewed{' '}
          {new Date(e.last).toLocaleString()}
        </p>
      )}
      {e.next > 0 && <small>Next review {new Date(e.next).toLocaleString()}</small>}
    </div>
  )
}
