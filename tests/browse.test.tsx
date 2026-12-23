import { useState } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { vi, test, expect } from 'vitest'
import { Explorer } from '../src/library/Explorer'
import { Phrases } from '../src/library/Phrases'
import { Appearance } from '../src/shared/Appearance'
import { useDisplay } from '../src/shared/display'
import { useFilters } from '../src/library/remember'
import { empty, initial, phraseInitial, words, phrases } from '../src/model'

function Library({ sentences = false }) {
  const display = useDisplay()
  const [filters, set] = useFilters(
    sentences ? 'phrases' : 'words',
    sentences ? phraseInitial : initial,
  )
  const [p, update] = useState(empty)
  const props = { display, filters, set, p, update, practice: vi.fn() }
  return (
    <div className="app">
      {sentences ? <Phrases {...props} show={vi.fn()} /> : <Explorer {...props} />}
    </div>
  )
}
const rows = () => screen.getAllByRole('article')
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const search = (value: string) =>
  fireEvent.change(screen.getByLabelText('Search words'), { target: { value } })

test('unmatched searches disable practice and clearing them restores the first batch', () => {
  render(<Library />)
  fireEvent.click(screen.getByText('Load 25 more'))
  expect(rows()).toHaveLength(50)
  search('zzzzzzzzzz')
  expect(screen.queryAllByRole('article')).toHaveLength(0)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: /Practice/ }).disabled).toBe(true)
  fireEvent.click(screen.getByText('Show all words'))
  expect(rows()).toHaveLength(25)
})

test('changing status or favorite leaves details closed and filters apply only on confirmation', () => {
  render(<Library />)
  const first = within(rows()[0])
  fireEvent.click(first.getByLabelText('Favorite'))
  fireEvent.change(first.getByLabelText('Learning status'), { target: { value: 'Mastered' } })
  expect(first.getByLabelText('Favorite').getAttribute('aria-pressed')).toBe('true')
  expect(first.getByLabelText('Details for ' + words[0].de).getAttribute('aria-expanded')).toBe(
    'false',
  )
  click('Filters and sorting')
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.queryByLabelText('Word layout')).toBeNull()
  fireEvent.click(dialog.getByText('Not learned only'))
  click('Close filters')
  expect(screen.getByText('25 of 1000')).toBeTruthy()
  click('Filters and sorting')
  expect(dialog.getByLabelText<HTMLInputElement>('Mastered').checked).toBe(true)
  fireEvent.click(dialog.getByLabelText('Mastered'))
  fireEvent.click(dialog.getByLabelText('Learning'))
  fireEvent.click(dialog.getByText('Show 999 words'))
  expect(screen.getByText('25 of 999')).toBeTruthy()
  fireEvent.click(screen.getByText('Reset all'))
  click('Favorites')
  expect(rows()).toHaveLength(1)
  expect(within(rows()[0]).getByLabelText<HTMLSelectElement>('Learning status').value).toBe(
    'Mastered',
  )
})

test('word search and hidden English survive remount but an individual reveal is temporary', () => {
  localStorage.setItem('words', 'broken JSON')
  const view = render(<Library />)
  search('der Fall')
  fireEvent.click(screen.getByText('Hide English'))
  click('Reveal translation for der Fall')
  expect(screen.getByText('case, instance, fall')).toBeTruthy()
  view.unmount()
  render(<Library />)
  expect(screen.getByLabelText<HTMLInputElement>('Search words').value).toBe('der Fall')
  expect(screen.queryByText('case, instance, fall')).toBeNull()
  click('Details for der Fall')
  expect(screen.getByText('Singular')).toBeTruthy()
  expect(screen.queryByText('case, instance, fall')).toBeNull()
  click('Details for der Fall')
  expect(screen.queryByText('Singular')).toBeNull()
})

test('phrases reveal one translation at a time and formality changes hide it again', () => {
  render(<Library sentences />)
  fireEvent.click(screen.getByText('Hide English'))
  const [a, b] = rows().map((row) => within(row))
  fireEvent.click(a.getByLabelText('Reveal translation'))
  expect(a.getByRole('heading')).toBeTruthy()
  fireEvent.click(b.getByLabelText('Reveal translation'))
  expect(a.queryByRole('heading')).toBeNull()
  const paired = phrases.find((w) => w.german.formal)!
  fireEvent.click(screen.getByText('Formal · Sie', { selector: 'button' }))
  expect(b.queryByRole('heading')).toBeNull()
  fireEvent.change(screen.getByLabelText('Search phrases'), { target: { value: paired.en } })
  expect(screen.getByText(paired.german.formal!)).toBeTruthy()
  expect(screen.queryByText(paired.de)).toBeNull()
})

test('duplicate intersections load one batch, leaving cancels pending work, and stale events are ignored', () => {
  vi.useFakeTimers()
  const events: ((visible: boolean) => void)[] = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        events.push((visible) => callback([{ isIntersecting: visible }]))
      }
      observe() {}
      disconnect() {}
    },
  )
  render(<Library />)
  function advance(ms: number) {
    void act(() => vi.advanceTimersByTime(ms))
  }
  events[0](true)
  events[0](true)
  advance(0)
  expect(rows()).toHaveLength(50)
  events[0](true)
  events[1](true)
  advance(349)
  expect(rows()).toHaveLength(50)
  events[1](false)
  advance(1)
  expect(rows()).toHaveLength(50)
  events[1](true)
  advance(0)
  expect(rows()).toHaveLength(75)
  events[2](true)
  search('der Fall')
  advance(400)
  expect(rows()).toHaveLength(1)
  expect(screen.queryByText('1 of 1')).toBeNull()
  expect(screen.queryByText(/Load .* more/)).toBeNull()
})

function Settings() {
  return <Appearance display={useDisplay()} />
}
test('appearance ignores retired palettes and remembers layout and detail choices', () => {
  localStorage.setItem('wort-palette', 'Plum')
  const view = render(<Settings />)
  click('Appearance')
  const selected = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('aria-pressed')
  expect(screen.queryByText('Site colors')).toBeNull()
  expect(screen.queryByRole('button', { name: /Terracotta|Plum|Original|Lagoon/ })).toBeNull()
  expect(selected('Inline')).toBe('true')
  for (const name of ['Side panel', 'Compact', 'Done'])
    fireEvent.click(screen.getByRole('button', { name }))
  view.unmount()
  render(<Settings />)
  click('Appearance')
  for (const name of ['Side panel', 'Compact']) expect(selected(name)).toBe('true')
})

test('the side panel respects hidden English and closes without changing the search', () => {
  localStorage.setItem('wort-detail', 'Side panel')
  localStorage.setItem('wort-hide-english', 'true')
  render(<Library />)
  search('der Fall')
  click('Details for der Fall')
  const panel = within(screen.getByRole('dialog'))
  expect(panel.queryByText('case, instance, fall')).toBeNull()
  fireEvent.click(panel.getByText('Reveal English'))
  expect(panel.getByText('case, instance, fall')).toBeTruthy()
  click('Close details')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByLabelText<HTMLInputElement>('Search words').value).toBe('der Fall')
})

test('each class on a multi-class word filters independently and retains search and favorites', () => {
  render(<Library />)
  search('zu')
  const row = screen.getByLabelText('Details for zu').closest('article')!
  fireEvent.click(within(row).getByLabelText('Favorite'))
  click('Favorites')
  const label = (name: string) => screen.getByLabelText('Filter by word class: ' + name)
  fireEvent.click(label('Preposition'))
  expect(label('Preposition').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(label('Adverb'))
  expect(label('Preposition').getAttribute('aria-pressed')).toBe('false')
  expect(label('Adverb').getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByLabelText('Details for zu').getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByLabelText<HTMLInputElement>('Search words').value).toBe('zu')
  expect(screen.getByLabelText('Favorites').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(label('Adverb'))
  expect(label('Adverb').getAttribute('aria-pressed')).toBe('false')
  expect(rows()).toHaveLength(1)
})

test('word details omit history and show four tense tables and spoken examples', () => {
  render(<Library />)
  search('gehen')
  click('Details for gehen')
  const details = screen.getByLabelText('Details for gehen').closest('article')!
  expect(details.querySelectorAll('dl.forms')).toHaveLength(4)
  expect(details.querySelectorAll('dl.forms dd')).toHaveLength(24)
  expect(within(details).getByText('Perfekt · sein')).toBeTruthy()
  expect(within(details).getByText('Ich gehe nach Hause.')).toBeTruthy()
  expect(within(details).queryByText('Learning history')).toBeNull()
  search('der Fall')
  click('Details for der Fall')
  expect(screen.queryByText('Learning history')).toBeNull()
})
