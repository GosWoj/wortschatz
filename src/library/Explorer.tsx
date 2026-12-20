import { Details } from './Details.tsx'
import { useState, useMemo } from 'react'
import { Eye, EyeOff, ChevronDown, ChevronRight } from 'lucide-react'
import { initial, filterWords, classes, type Filters } from '../model.ts'
import { Browse, type BrowseProps } from './Browse.tsx'
import { Status, Favorite, controls, Sound, type Props } from '../shared/shared.tsx'
import { useBatches } from './useBatches.ts'
import { WordPanel } from '../shared/Appearance.tsx'
export function Explorer(props: Props & BrowseProps) {
  const { filters: f, set, p } = props
  const { hidden, toggleEnglish } = props.display
  const [revealed, reveal] = useState<number | null>(null)

  const [open, expand] = useState(0)

  const list = useMemo(() => filterWords(f, p), [f, p])
  const { limit, edge, resetLimit, more, load } = useBatches(
    list.length,
    'words',
    JSON.stringify(f),
  )
  function patch(change: Partial<Filters>) {
    set({ ...f, ...change })
    reveal(null)
    resetLimit()
    expand(0)
  }
  function toggleLabel(field: 'kind' | 'level', value: string) {
    patch({ [field]: f[field] === value ? '' : value })
    window.scrollTo(0, 0)
  }
  const reset = () => patch({ ...initial })
  return (
    <>
      <Browse
        {...props}
        patch={patch}
        count={list.length}
        hide={() => {
          reveal(null)
          toggleEnglish()
        }}
      />
      <div className="table panel">
        <div className="row head">
          {['Rank', 'German', 'English', 'Word class', 'CEFR', 'Topic', 'Status'].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        {list.slice(0, limit).map((w) => {
          const c = controls(props, w),
            visible = open === w.rank
          const translated = !hidden || revealed === w.rank
          const displayWord = translated
            ? w
            : { ...w, plural: w.plural.replace(/\s*\([^)]*\)| with numbers/g, '') }
          const flip = () => expand(visible ? 0 : w.rank)
          const parts = w.kind.split(' / ').filter((k) => classes.includes(k))
          return (
            <article data-item={w.rank} key={w.rank}>
              <div
                className={'row item ' + (visible ? 'expanded' : '')}
                onClick={(event) => {
                  if (!(event.target as Element).closest('button,label,select')) flip()
                }}
              >
                <div className="word-meta">
                  <span className="rank">{w.rank}</span>{' '}
                  <div className="tags">
                    {parts.map((k) => (
                      <button
                        key={k}
                        className={'tag ' + k}
                        aria-label={'Filter by word class: ' + k}
                        aria-pressed={f.kind === k}
                        title={'Filter by word class: ' + k}
                        onClick={() => toggleLabel('kind', k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                  <button
                    className="level"
                    aria-label={'Filter by CEFR level: ' + w.level}
                    aria-pressed={f.level === w.level}
                    title={'Filter by estimated CEFR level: ' + w.level}
                    onClick={() => toggleLabel('level', w.level)}
                  >
                    {w.level}
                  </button>
                  <span className="topic">{w.topic}</span>
                </div>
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
              {visible &&
                (props.display.detail === 'Inline' ? (
                  <Details collapsible w={displayWord} translated={translated} />
                ) : (
                  <WordPanel
                    word={displayWord}
                    translated={translated}
                    hidden={hidden}
                    toggle={() => reveal(translated ? null : w.rank)}
                    close={() => expand(0)}
                  />
                ))}
            </article>
          )
        })}
        {!list.length && (
          <div className="center">
            No matches. <button onClick={reset}>Show all words</button>
          </div>
        )}
      </div>
      {list.length > 0 && (
        <div className="paging">
          <span role="status">
            {Math.min(limit, list.length)} of {list.length}
          </span>
          {more > 0 && (
            <button ref={edge} className="box" onClick={load}>
              Load {more} more
            </button>
          )}
        </div>
      )}
    </>
  )
}
