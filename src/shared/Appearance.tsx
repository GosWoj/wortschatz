import { Details } from '../library/Details.tsx'
import { useEffect, useRef, useState } from 'react'
import { Palette, X, Check, PanelRight, Rows2 } from 'lucide-react'
import { details, palettes, layouts, type Display } from './display.ts'
import type { Word } from '../model.ts'
import { Sound } from './shared.tsx'

export function Appearance({ display: d }: { display: Display }) {
  const [detail, choose] = useState(d.detail)
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="icon theme"
        title="Appearance"
        aria-label="Appearance"
        onClick={() => ref.current?.showModal()}
      >
        <Palette size={20} />
      </button>
      <dialog
        ref={ref}
        className="appearance"
        onClose={() => d.setDetail(detail)}
        aria-labelledby="appearance-heading"
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close()
        }}
      >
        <div>
          <div className="between">
            <h2 id="appearance-heading">Appearance</h2>
            <button
              className="icon"
              aria-label="Close settings"
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </div>
          <h3>Site colors</h3>
          <div className="swatches">
            {palettes.map((name) => (
              <button
                key={name}
                data-palette={name}
                aria-pressed={name === d.palette}
                onClick={() => d.setPalette(name)}
              >
                <span className="sample">
                  <i />
                  <i />
                  <i />
                </span>
                {name}
                {name === d.palette && <Check size={16} />}
              </button>
            ))}
          </div>
          <h3>Word layout</h3>
          <div className="switch layout-setting">
            {layouts.map((name) => (
              <button key={name} aria-pressed={name === d.layout} onClick={() => d.setLayout(name)}>
                {name}
              </button>
            ))}
          </div>
          <h3>Word details</h3>
          <div className="detail-options">
            {details.map((name) => (
              <button key={name} aria-pressed={name === detail} onClick={() => choose(name)}>
                {name === 'Inline' ? <Rows2 size={20} /> : <PanelRight size={20} />}
                {name}
                {name === detail && <Check size={16} />}
              </button>
            ))}
          </div>
          <p>
            {detail === 'Inline'
              ? 'Open individual sections below a word in the list.'
              : 'Open a focused view without shifting the list.'}
          </p>
          <button className="primary" onClick={() => ref.current?.close()}>
            Done
          </button>
        </div>
      </dialog>
    </>
  )
}

export function WordPanel({
  word,
  translated,
  hidden,
  toggle,
  close,
}: {
  word: Word
  translated: boolean
  hidden: boolean
  toggle: () => void
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="word-panel"
      ref={ref}
      aria-labelledby="word-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div className="panel-title">
          <div className="between">
            <span>Word #{word.rank}</span>
            <button aria-label="Close details" className="icon" onClick={close}>
              <X />
            </button>
          </div>
          <h2 id="word-title" lang="de">
            {word.de} <Sound value={word.de} />
          </h2>
          {translated && <p>{word.en}</p>}
          {hidden && (
            <button className="peek" onClick={toggle}>
              {translated ? 'Hide English' : 'Reveal English'}
            </button>
          )}
        </div>
        <Details w={word} translated={translated} />
      </div>
    </dialog>
  )
}
