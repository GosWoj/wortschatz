import { useState, useMemo } from 'react'
import {
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  AlignJustify,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Layers,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import {
  initial,
  filterWords,
  classes,
  levels,
  topics,
  genders,
  types,
  statuses,
  type Filters,
} from './model.ts'
import { Select, Status, Favorite, controls, Details, Sound, type Props } from './shared.tsx'
import { layouts, type Display } from './display.ts'
const viewIcons = { Cards: LayoutGrid, List, Compact: AlignJustify }
export function Explorer(
  props: Props & {
    display: Display
    filters: Filters
    set: (f: Filters) => void
    practice: () => void
  },
) {
  const { filters: f, set, practice, p } = props
  const { layout, setLayout, hidden, toggleEnglish, temporary } = props.display
  const [revealed, reveal] = useState<number | null>(null)
  const [panel, toggle] = useState(false)
  const [open, expand] = useState(0)
  const [page, go] = useState(0)
  const list = useMemo(() => filterWords(f, p), [f, p])
  const last = Math.max(0, Math.ceil(list.length / 25) - 1),
    current = Math.min(last, page)
  function patch(change: Partial<Filters>) {
    set({ ...f, ...change })
    reveal(null)
    go(0)
    expand(0)
  }
  const facets = [
    ['kind', 'Word class', classes],
    ['level', 'CEFR level', levels],
    ['topic', 'Topic', topics],
    ['gender', 'Noun gender', genders],
    ['type', 'Verb type', types],
    ['status', 'Learning status', statuses],
  ] as const
  const active = facets.filter(([k]) => f[k])
  const reset = () => patch({ ...initial })
  return (
    <>
      <div className="heading">
        <h1>Vocabulary</h1>
        <button className="primary" disabled={!list.length} onClick={practice}>
          <Layers size={19} />
          Practice<span className="wide"> words</span>
        </button>
      </div>
      <div className="toolbar">
        <div className="search">
          <Search size={21} />
          <input
            aria-label="Search vocabulary"
            placeholder="Search German or English…"
            value={f.query}
            onChange={(e) => patch({ query: e.target.value })}
          />
          {f.query && (
            <button aria-label="Clear search" onClick={() => patch({ query: '' })}>
              <X size={18} />
            </button>
          )}
        </div>
        <button
          aria-expanded={panel}
          className={'box ' + (panel || active.length ? 'selected' : '')}
          onClick={() => toggle(!panel)}
        >
          <SlidersHorizontal size={17} />
          Filters {active.length || ''}
        </button>
        <button
          aria-pressed={f.favorite}
          className={'box ' + (f.favorite ? 'selected' : '')}
          onClick={() => patch({ favorite: !f.favorite })}
        >
          <Star size={18} fill={f.favorite ? 'currentColor' : 'none'} />
          Favorites
        </button>
        <label className="box sort">
          <ArrowUpDown size={17} />
          {f.sort}
          <ChevronDown size={16} />
          <select
            aria-label="Sort vocabulary"
            value={f.sort}
            onChange={(e) => patch({ sort: e.target.value })}
          >
            {['Frequency', 'German A–Z', 'Learning progress'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {panel && (
        <div className="panel fields">
          {facets.map(([k, label, options]) => (
            <Select
              key={k}
              label={label}
              options={options}
              value={f[k]}
              change={(v) => patch({ [k]: v })}
            />
          ))}
        </div>
      )}
      {temporary && <p role="status">Display choices will last only for this session.</p>}
      <div className="viewbar">
        <div className="summary" aria-live="polite">
          {list.length.toLocaleString('en')} {list.length === 1 ? 'word' : 'words'}
          {active.map(([k]) => (
            <button key={k} onClick={() => patch({ [k]: '' })}>
              {f[k]} ×
            </button>
          ))}
          {(active.length > 0 || f.query || f.favorite) && (
            <button onClick={reset}>Clear all</button>
          )}
        </div>
        <div className="viewcontrols">
          <button
            className="visibility"
            onClick={() => {
              reveal(null)
              toggleEnglish()
            }}
          >
            {hidden ? <Eye size={17} /> : <EyeOff size={17} />}{' '}
            {hidden ? 'Show English' : 'Hide English'}
          </button>
          <div className="switch" role="group" aria-label="Vocabulary layout">
            {layouts.map((name) => {
              const Icon = viewIcons[name]
              return (
                <button
                  key={name}
                  title={name}
                  aria-label={name}
                  aria-pressed={layout === name}
                  onClick={() => setLayout(name)}
                >
                  <Icon size={16} />
                  <span>{name}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="table panel">
        <div className="row head">
          {['Rank', 'German', 'English', 'Word class', 'CEFR', 'Topic', 'Status'].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        {list.slice(current * 25, current * 25 + 25).map((w) => {
          const c = controls(props, w),
            visible = open === w.rank
          const translated = !hidden || revealed === w.rank
          const displayWord = translated
            ? w
            : { ...w, plural: w.plural.replace(/\s*\([^)]*\)| with numbers/g, '') }
          const flip = () => expand(visible ? 0 : w.rank)
          const parts = w.kind.split(' / ').filter((k) => classes.includes(k))
          return (
            <article key={w.rank}>
              <div
                className={'row item ' + (visible ? 'expanded' : '')}
                onClick={(event) => {
                  if (!(event.target as Element).closest('button,label,select')) flip()
                }}
              >
                <span className="rank">{w.rank}</span>
                <div className="german">
                  <button aria-expanded={visible} lang="de" onClick={flip}>
                    {w.de.split(/\b(der|die|das)\b/g).map((part, i) => (
                      <span key={i} className={w.article && i % 2 ? 'a' + part : ''}>
                        {part}
                      </span>
                    ))}
                  </button>
                  <Sound value={w.de} />
                </div>
                <span className="english">
                  {translated && w.en}
                  {hidden && (
                    <button
                      className="peek"
                      aria-expanded={translated}
                      aria-label={(translated ? 'Hide' : 'Reveal') + ' translation for ' + w.de}
                      onClick={() => reveal(translated ? null : w.rank)}
                    >
                      {translated ? (
                        <EyeOff size={15} />
                      ) : (
                        <>
                          <Eye size={15} />
                          Reveal
                        </>
                      )}
                    </button>
                  )}
                  {w.plural && <small>Plural · {displayWord.plural}</small>}
                </span>
                <div className="tags">
                  {parts.map((k) => (
                    <span key={k} className={'tag ' + k}>
                      {k}
                    </span>
                  ))}
                </div>
                <span className="level" title="Estimated CEFR">
                  {w.level}
                </span>
                <span className="topic">{w.topic}</span>
                <Status {...c} />
                <Favorite {...c} />
                <button
                  className="icon arrow"
                  aria-label={'Details for ' + w.de}
                  aria-expanded={visible}
                  onClick={flip}
                >
                  {visible ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </button>
              </div>
              {visible && <Details w={displayWord} e={c.entry} translated={translated} />}
            </article>
          )
        })}
        {!list.length && (
          <div className="center">
            No matches. <button onClick={reset}>Show all words</button>
          </div>
        )}
      </div>
      {last > 0 && (
        <div className="paging">
          <button
            className="box"
            disabled={!current}
            aria-label="Previous page"
            onClick={() => {
              reveal(null)
              go(current - 1)
              scrollTo(0, 0)
            }}
          >
            <ChevronLeft />
          </button>
          Page {current + 1} of {last + 1}
          <button
            aria-label="Next page"
            className="box"
            disabled={current === last}
            onClick={() => {
              reveal(null)
              go(current + 1)
              scrollTo(0, 0)
            }}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  )
}
