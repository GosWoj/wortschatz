import { useState, type ReactNode } from 'react'
import { Volume2, Star, ChevronDown } from 'lucide-react'
import { blank, statuses, mark, type Item, type Progress, type Entry } from '../model.ts'
export type Props = { p: Progress; update: (p: Progress) => void }
export function Sound({
  value,
  lang = 'de',
  listen = false,
}: {
  value: string
  lang?: 'de' | 'en'
  listen?: boolean
}) {
  const [warning, set] = useState(false)
  function play() {
    const engine = window.speechSynthesis
    const voice = engine?.getVoices().find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === lang)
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
      <button
        className={listen ? 'box audio-prompt' : 'sound icon'}
        aria-label={listen ? 'Play German audio' : 'Pronounce ' + value}
        onClick={play}
      >
        <Volume2 size={17} />
        {listen && 'Play German audio'}
      </button>
      {warning && (
        <button role="alert" className="notice" onClick={() => set(false)}>
          {lang === 'de' ? 'German' : 'English'} audio unavailable. Check your device’s voices. ×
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
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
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
        onChange={(e) => edit(mark(entry, statuses[e.target.selectedIndex]))}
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
export function controls({ p, update }: Props, w: Item) {
  return {
    entry: p.entries[w.rank] ?? blank,
    edit: (e: Entry) => update({ ...p, entries: { ...p.entries, [w.rank]: e } }),
  }
}
export function DetailSection({
  title,
  collapsible,
  children,
}: {
  title: string
  collapsible: boolean
  children: ReactNode
}) {
  if (!collapsible)
    return (
      <>
        <h4>{title}</h4>
        {children}
      </>
    )
  return (
    <details className="word-section">
      <summary>
        {title}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  )
}
