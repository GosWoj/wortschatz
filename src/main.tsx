import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Layers,
  PenLine,
  CalendarCheck,
  ChartNoAxesColumn,
  Sun,
  Moon,
} from 'lucide-react'
import './style.css'
import './display.css'
import './appearance.css'
import { Appearance } from './Appearance.tsx'
import { useDisplay } from './display.ts'
import {
  empty,
  load,
  save,
  storageKey,
  initial,
  words,
  filterWords,
  type Progress,
  type Word,
} from './model.ts'
import { Explorer } from './Explorer.tsx'
import { Study } from './Study.tsx'
import { Dashboard } from './Progress.tsx'
const routes = ['vocabulary', 'flashcards', 'exercises', 'daily-review', 'progress']
const names = ['Vocabulary', 'Flashcards', 'Exercises', 'Daily review', 'Progress']
const icons = [BookOpen, Layers, PenLine, CalendarCheck, ChartNoAxesColumn]
const route = () => Math.max(0, routes.indexOf(location.hash.slice(1)))
function App() {
  const display = useDisplay()
  const [page, navigate] = useState(route)
  const [warning, warn] = useState('')
  const [locked, lock] = useState(false)
  const [p, set] = useState(() => {
    try {
      return load(localStorage)
    } catch {
      lock(true)
      warn('Cannot read saved progress. Changes stay in memory until you import a valid backup.')
      return empty
    }
  })
  const [dark, theme] = useState(() => {
    try {
      return localStorage.getItem('wort-theme') === 'dark'
    } catch {
      return false
    }
  })
  const [filters, filter] = useState(initial)
  const [subset, scope] = useState<Word[] | null>(null)
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    window.speechSynthesis?.getVoices()
    function change() {
      navigate(route())
      tick(Date.now())
      scrollTo(0, 0)
      if (route() !== 1) scope(null)
    }
    function sync(e: StorageEvent) {
      if (e.key === storageKey)
        try {
          set(load(localStorage))
          lock(false)
          warn('')
        } catch {
          lock(true)
          warn('Unable to read changes from another tab. Changes stay in memory.')
        }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('storage', sync)
    const timer = setInterval(() => tick(Date.now()), 30000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('storage', sync)
    }
  }, [])
  function update(next: Progress, importing = false) {
    set(next)
    tick(Date.now())
    try {
      if (locked && !importing) return
      save(localStorage, next)
      lock(false)
      warn('')
    } catch {
      warn('Progress is in memory only. Export a backup before closing this page.')
    }
  }
  const due = words
    .filter((w) => {
      const n = p.entries[w.rank]?.next
      return n && n <= now
    })
    .sort((a, b) => p.entries[a.rank].next - p.entries[b.rank].next)
  const props = { p, update }
  return (
    <div
      data-palette={display.palette}
      data-layout={display.layout}
      className={dark ? 'app dark' : 'app'}
    >
      <header>
        <div className="shell">
          <a href="#vocabulary" className="brand">
            <span>W</span>Wortschatz
          </a>
          <nav>
            {routes.map((r, i) => {
              const Icon = icons[i]
              return (
                <a key={r} href={'#' + r} aria-current={page === i ? 'page' : undefined}>
                  <Icon size={18} />
                  {names[i]}
                </a>
              )
            })}
          </nav>
          <div className="themes">
            <Appearance display={display} />
            <button
              className="icon theme"
              aria-label={dark ? 'Light mode' : 'Dark mode'}
              onClick={() => {
                theme(!dark)
                try {
                  localStorage.setItem('wort-theme', dark ? 'light' : 'dark')
                } catch {
                  warn('Theme cannot be saved.')
                }
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        {warning && <p role="alert">{warning}</p>}
        {page === 0 ? (
          <Explorer
            {...props}
            display={display}
            filters={filters}
            set={filter}
            practice={() => {
              const list = filterWords(filters, p)
              scope(list.length === 1000 ? null : list)
              location.hash = 'flashcards'
            }}
          />
        ) : page === 4 ? (
          <Dashboard
            {...props}
            update={(next) => update(next, true)}
            due={due.length}
            show={(rank) => {
              filter({ ...initial, query: words[rank - 1].de })
              location.hash = 'vocabulary'
            }}
          />
        ) : (
          <Study
            key={page}
            {...props}
            title={names[page]}
            source={page === 3 ? due : (subset ?? words)}
            clear={subset ? () => scope(null) : undefined}
          />
        )}
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
