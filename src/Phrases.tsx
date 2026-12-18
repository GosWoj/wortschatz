import { useMemo, useState } from 'react'
import { Eye, EyeOff, ArrowUpRight } from 'lucide-react'
import { filterPhrases, phraseInitial, variants, words, type Filters } from './model.ts'
import { Browse, type BrowseProps } from './Browse.tsx'
import { controls, DetailSection, Status, Sound, Favorite, type Props } from './shared.tsx'
import { useBatches } from './useBatches.ts'

export function Phrases(props: Props & BrowseProps & { show: (id: number) => void }) {
  const { p, display, filters: f } = props
  const [visible, reveal] = useState(0)
  const list = useMemo(() => filterPhrases(f, p), [f, p])
  const { limit, edge, resetLimit, more, load } = useBatches(
    list.length,
    'phrases',
    JSON.stringify(f),
  )
  function patch(change: Partial<Filters>) {
    props.set({ ...f, ...change })
    resetLimit()
    reveal(0)
  }
  return (
    <>
      <Browse
        {...props}
        phrases
        count={list.length}
        patch={patch}
        hide={() => {
          display.toggleEnglish()
          reveal(0)
        }}
      />
      <div className="phrase-grid">
        {list.slice(0, limit).map((w) => {
          const c = controls(props, w)
          const translated = !display.hidden || visible === w.rank
          return (
            <article data-item={w.rank} className="panel sentence" key={w.id}>
              <div className="between">
                <span className="situation">{w.topic}</span>
                <Favorite {...c} />
              </div>
              <div className="translation">
                {translated && <h3>{w.en}</h3>}
                {display.hidden && (
                  <button
                    className="peek"
                    aria-label={translated ? 'Hide translation' : 'Reveal translation'}
                    onClick={() => reveal(translated ? 0 : w.rank)}
                  >
                    {translated ? (
                      <EyeOff size={16} />
                    ) : (
                      <>
                        <Eye size={16} />
                        Reveal
                      </>
                    )}
                  </button>
                )}
              </div>
              {variants(w, f.register).map((v) => (
                <div key={v.label} className="phrase-form between">
                  <div>
                    <b>{v.label === 'Both' ? 'Informal & formal' : v.label}</b>
                    <div lang="de">{v.text}</div>
                  </div>
                  <Sound value={v.text} />
                </div>
              ))}
              <div className="phrase-bottom">
                <Status {...c} />
                {translated && w.note && (
                  <DetailSection title="Usage and context" collapsible>
                    <p>{w.note}</p>
                  </DetailSection>
                )}
                <DetailSection title="Related vocabulary" collapsible>
                  <div className="related">
                    {w.related.map((rank) => (
                      <button key={rank} onClick={() => props.show(rank)}>
                        {words[rank - 1].de} <ArrowUpRight size={14} />
                      </button>
                    ))}
                  </div>
                </DetailSection>
                <DetailSection title="Learning history" collapsible>
                  <p>
                    {c.entry.reviews} reviews · {c.entry.correct} correct · {c.entry.incorrect}{' '}
                    missed
                  </p>
                  {!!c.entry.last && (
                    <small>Last reviewed {new Date(c.entry.last).toLocaleString()}</small>
                  )}
                  {!!c.entry.next && (
                    <small>Next review {new Date(c.entry.next).toLocaleString()}</small>
                  )}
                </DetailSection>
              </div>
            </article>
          )
        })}
      </div>
      {!list.length && (
        <div className="center">
          No matches. <button onClick={() => patch(phraseInitial)}>Show all phrases</button>
        </div>
      )}
      <div className="paging">
        {more > 0 && (
          <button className="box" ref={edge} onClick={load}>
            Load {more} more
          </button>
        )}
        <button onClick={() => window.scrollTo(0, 0)}>Back to top</button>
      </div>
    </>
  )
}
