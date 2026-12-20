import { useEffect, useState, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Layers,
  MessagesSquare,
  CalendarCheck,
  ChartNoAxesColumn,
  Sun,
  Moon,
} from 'lucide-react'
import './style.css'
import './display.css'
import './appearance.css'
import './mobile.css'
import './learning.css'
import { useFilters } from './remember.ts'
import { Phrases } from './Phrases.tsx'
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
  catalogue,
  byId,
  phraseInitial,
  filterPhrases,
} from './model.ts'
import { Explorer } from './Explorer.tsx'
import { Study, type Selection } from './Study.tsx'
import { Dashboard } from './Progress.tsx'
const routes = ['vocabulary', 'phrases', 'practice', 'daily-review', 'progress']
const names = ['Words', 'Phrases', 'Practice', 'Review', 'Progress']
const icons = [BookOpen, MessagesSquare, Layers, CalendarCheck, ChartNoAxesColumn]
const route = (hash: string) =>
  ['#exercises', '#flashcards', '#missed'].includes(hash)
    ? 2
    : Math.max(0, routes.indexOf(hash.slice(1)))
history.scrollRestoration = 'manual'
function App() {
  const display = useDisplay()
  const [path, navigate] = useState(location.hash)
  // Keep the mounted page and its React key on the same navigation event.
  const page = route(path)
  useLayoutEffect(() => {
    if (page > 1) window.scrollTo(0, 0)
  }, [page])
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
  const [filters, filter] = useFilters('wort-word-filters', initial)
  const [phraseFilters, filterPhrase] = useFilters('wort-phrase-filters', phraseInitial)
  const [subset, scope] = useState<Selection | null>(null)
  function practice(s: Selection | null) {
    scope(s)
    location.hash = 'practice'
  }
  function show(rank: number) {
    const item = byId.get(rank)!
    if ('german' in item) {
      filterPhrase({ ...phraseInitial, query: item.en })
      location.hash = 'phrases'
    } else {
      filter({ ...initial, query: item.de })
      location.hash = 'vocabulary'
    }
  }
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    window.speechSynthesis?.getVoices()
    function change() {
      navigate(location.hash)
      tick(Date.now())
      if (route(location.hash) !== 2) scope(null)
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
  const due = catalogue
    .filter((w) => {
      const n = p.entries[w.rank]?.next
      return n && n <= now
    })
    .sort((a, b) => p.entries[a.rank].next - p.entries[b.rank].next)
  const future = Object.values(p.entries)
    .map((e) => e.next)
    .filter((t) => t > now)
  function learn() {
    const items = words.filter(
      (w) =>
        !p.entries[w.rank]?.reviews &&
        (!p.entries[w.rank] || p.entries[w.rank].status === 'Not learned'),
    )
    practice(items.length ? { items, phrases: false, newOnly: true } : null)
  }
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
              practice(list.length === words.length ? null : { phrases: false, items: list })
            }}
          />
        ) : page === 1 ? (
          <Phrases
            {...props}
            display={display}
            filters={phraseFilters}
            set={filterPhrase}
            show={show}
            practice={() =>
              practice({
                phrases: true,
                items: filterPhrases(phraseFilters, p),
                register: phraseFilters.register,
              })
            }
          />
        ) : page === 4 ? (
          <Dashboard
            {...props}
            restoreProgress={(next) => {
              update(next, true)
              try {
                localStorage.removeItem('wort-session-review')
                localStorage.removeItem('wort-session-practice')
              } catch {
                /* Storage error is reported by update. */
              }
            }}
            due={due.length}
            show={show}
          />
        ) : (
          <Study
            key={path}
            {...props}
            daily={page === 3}
            due={due}
            next={future.length ? Math.min(...future) : 0}
            scope={page === 3 ? null : subset}
            learn={learn}
          />
        )}
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
