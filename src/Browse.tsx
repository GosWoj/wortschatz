import { useEffect, useRef, useState, useMemo } from 'react'
import {
  AlignJustify,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Eye,
  EyeOff,
  Layers,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import {
  initial,
  phraseInitial,
  filterWords,
  filterPhrases,
  classes,
  levels,
  topics,
  genders,
  types,
  statuses,
  toggleStatus,
  situations,
  registers,
  type Filters,
  type Progress,
} from './model.ts'
import { layouts, type Display } from './display.ts'
import { Select } from './shared.tsx'

const viewIcons = { Cards: LayoutGrid, List, Compact: AlignJustify }
export type BrowseProps = {
  display: Display
  filters: Filters
  set: (f: Filters) => void
  practice: () => void
}
export function Browse({
  display: d,
  filters: f,
  p,
  practice,
  patch,
  count,
  hide,
  phrases = false,
}: Omit<BrowseProps, 'set'> & {
  p: Progress
  patch: (v: Partial<Filters>) => void
  count: number
  hide: () => void
  phrases?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [showTop, setShowTop] = useState(false)
  const sheet = useRef<HTMLDialogElement>(null)
  const [draft, change] = useState(f)
  const defaults = phrases ? phraseInitial : initial
  const noun = phrases ? 'phrase' : 'word'
  const title = phrases ? 'Phrases' : 'Words'
  const facets: [keyof Omit<Filters, 'favorite'>, string, string[]][] = phrases
    ? [
        ['topic', 'Situation', situations],
        ['kind', 'Formality', ['Paired forms', 'Shared wording']],
      ]
    : [
        ['kind', 'Word class', classes],
        ['level', 'CEFR level', levels],
        ['topic', 'Topic', topics],
        ['gender', 'Noun gender', genders],
        ['type', 'Verb type', types],
      ]
  const sorts = phrases
    ? ['Situation', 'English A–Z', 'Learning progress']
    : ['Frequency', 'German A–Z', 'Learning progress']
  const active = facets.filter(([k]) => f[k])
  const result = useMemo(
    () => (phrases ? filterPhrases : filterWords)(draft, p).length,
    [draft, p, phrases],
  )
  const activeCount = active.length + Number(!!f.status)
  const view = () => (
    <div className="switch" role="group" aria-label="Word layout">
      {layouts.map((name) => {
        const Icon = viewIcons[name]
        return (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={d.layout === name}
            onClick={() => d.setLayout(name)}
          >
            <Icon size={16} />
            <span>{name}</span>
          </button>
        )
      })}
    </div>
  )
  function apply(value: Partial<Filters>) {
    patch(value)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    let last = window.scrollY
    const app = document.querySelector('.app')!
    function updateTopButton() {
      setShowTop(window.scrollY >= 2 * window.innerHeight)
    }
    function scroll() {
      updateTopButton()
      const y = Math.max(0, window.scrollY)
      if (Math.abs(y - last) < 9 && y > 65) return
      app.classList.toggle('scrolled', y > 65 && y > last)
      last = y
    }
    updateTopButton()
    window.addEventListener('resize', updateTopButton)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      window.removeEventListener('resize', updateTopButton)
      window.removeEventListener('scroll', scroll)
      app.classList.remove('scrolled')
    }
  }, [])
  return (
    <>
      <div className="heading browse-heading">
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <button className="primary" disabled={!count} onClick={practice}>
          <Layers size={18} />
          Practice<span className="wide"> {noun}s</span>
        </button>
      </div>
      {showTop && (
        <button
          className="primary back-to-top"
          aria-label="Back to top"
          title="Back to top"
          onClick={() => {
            window.scrollTo(0, 0)
            heading.current?.focus({ preventScroll: true })
          }}
        >
          <ArrowUp size={23} aria-hidden="true" />
        </button>
      )}
      <div className="toolbar browse-bar">
        <div className="search">
          <Search size={20} />
          <input
            aria-label={'Search ' + noun + 's'}
            placeholder="German or English…"
            value={f.query}
            onChange={(e) => apply({ query: e.target.value })}
          />
          {f.query && (
            <button aria-label="Clear search" onClick={() => apply({ query: '' })}>
              <X size={18} />
            </button>
          )}
        </div>
        <button
          className={'box filter-open ' + (activeCount || f.sort !== sorts[0] ? 'selected' : '')}
          aria-label="Filters and sorting"
          aria-haspopup="dialog"
          onClick={() => {
            change(f)
            sheet.current?.showModal()
            sheet.current?.querySelector('.sheet-scroll')?.scrollTo(0, 0)
          }}
        >
          <SlidersHorizontal size={18} />
          <span className="wide">Filters</span>
          {activeCount || ''}
        </button>
        <button
          aria-pressed={f.favorite}
          aria-label="Favorites"
          className={'box fav-filter ' + (f.favorite ? 'selected' : '')}
          onClick={() => apply({ favorite: !f.favorite })}
        >
          <Star size={18} fill={f.favorite ? 'currentColor' : 'none'} />
          <span className="wide">Favorites</span>
        </button>
        <label className="box sort">
          <ArrowUpDown size={17} />
          {f.sort}
          <ChevronDown size={16} />
          <select
            aria-label={'Sort ' + noun + 's'}
            value={f.sort}
            onChange={(e) => apply({ sort: e.target.value })}
          >
            {sorts.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <dialog
        ref={sheet}
        className="filter-sheet"
        aria-label="Filters and sorting"
        onClick={(e) => {
          if (e.target === e.currentTarget) sheet.current?.close()
        }}
      >
        <div className="sheet-body">
          <div className="between">
            <h2>Filters</h2>
            <button
              className="icon"
              aria-label="Close filters"
              onClick={() => sheet.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="sheet-scroll">
            <fieldset className="status-filter">
              <legend>Show learning statuses</legend>
              <div>
                {statuses.map((s) => (
                  <label key={s}>
                    <input
                      type="checkbox"
                      checked={!draft.status || draft.status.split('|').includes(s)}
                      onChange={() => change({ ...draft, status: toggleStatus(draft.status, s) })}
                    />
                    {s}
                  </label>
                ))}
              </div>
              <button
                onClick={() =>
                  change({ ...draft, status: draft.status === statuses[0] ? '' : statuses[0] })
                }
              >
                {draft.status === statuses[0] ? 'All statuses' : 'Not learned only'}
              </button>
            </fieldset>
            <div className="sheet-fields">
              {facets.map(([k, label, options]) => (
                <Select
                  key={k}
                  label={label}
                  options={options}
                  value={draft[k]}
                  change={(v) => change({ ...draft, [k]: v })}
                />
              ))}
              <Select
                label="Sort by"
                value={draft.sort}
                options={sorts}
                all={false}
                change={(sort) => change({ ...draft, sort })}
              />
            </div>
            <label className="favorites-only">
              <input
                type="checkbox"
                checked={draft.favorite}
                onChange={(e) => change({ ...draft, favorite: e.target.checked })}
              />{' '}
              Favorites only
            </label>
          </div>
          <div className="between">
            <button onClick={() => change({ ...defaults, query: f.query, register: f.register })}>
              Reset filters
            </button>
            <button
              className="primary"
              onClick={() => {
                sheet.current?.close()
                apply(draft)
              }}
            >
              Show {result} {noun}
              {result === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </dialog>
      {d.temporary && <p role="status">Display choices will last only for this session.</p>}
      <div className="viewbar browser-options">
        <div className="summary" aria-live="polite">
          {count.toLocaleString('en')} {count === 1 ? noun : noun + 's'}
          {active.map(([k]) => (
            <button key={k} onClick={() => apply({ [k]: '' })}>
              {f[k]} ×
            </button>
          ))}
          {f.status && (
            <button onClick={() => apply({ status: '' })}>
              {f.status.split('|').join(' + ')} ×
            </button>
          )}
          {(activeCount > 0 ||
            f.query ||
            f.favorite ||
            f.sort !== defaults.sort ||
            f.register !== defaults.register) && (
            <button onClick={() => apply(defaults)}>Reset all</button>
          )}
        </div>
        <div className="viewcontrols">
          <button className="visibility" onClick={hide}>
            {d.hidden ? <Eye size={17} /> : <EyeOff size={17} />}
            {d.hidden ? 'Show English' : 'Hide English'}
          </button>
          {!phrases && view()}
        </div>
      </div>
      {phrases && (
        <div className="switch register" role="group" aria-label="German forms">
          {registers.map((r) => (
            <button key={r} aria-pressed={f.register === r} onClick={() => patch({ register: r })}>
              {r === 'Both' ? r : r === 'Informal' ? 'Informal · du' : 'Formal · Sie'}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
