import { fireEvent, render, screen, act } from '@testing-library/react'
import { expect, vi, test, beforeEach } from 'vitest'
import { App } from '../src/App'
import { empty, storageKey, review } from '../src/model'

function route(hash: string) {
  history.replaceState(null, '', '#' + hash)
  fireEvent(window, new Event('hashchange'))
}
beforeEach(() => route('vocabulary'))
const favorite = () => screen.getAllByLabelText('Favorite')[0]
function sync(value: string) {
  localStorage.setItem(storageKey, value)
  fireEvent(window, new StorageEvent('storage', { key: storageKey }))
}
test('corrupt data is protected until a valid cross-tab update unlocks saving', () => {
  localStorage.setItem(storageKey, 'bad')
  render(<App />)
  expect(screen.getByRole('alert').textContent).toMatch(/Cannot read/)
  fireEvent.click(favorite())
  expect(localStorage.getItem(storageKey)).toBe('bad')
  sync('{}')
  expect(screen.getByRole('alert').textContent).toMatch(/another tab/)
  sync(JSON.stringify(empty))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(favorite().getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(favorite())
  expect(localStorage.getItem(storageKey)).toContain('"favorite":true')
})
test('write failures leave changes available for export and warn about theme persistence', () => {
  const view = render(<App />)
  vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  fireEvent.click(favorite())
  expect(favorite().getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('alert').textContent).toMatch(/Export a backup/)
  fireEvent.click(screen.getByLabelText('Dark mode'))
  expect(screen.getByRole('alert').textContent).toMatch(/Theme cannot be saved/)
  expect(view.container.querySelector('.app.dark')).toBeTruthy()
})
test('theme survives remount and navigation between collections and practice', async () => {
  const view = render(<App />)
  fireEvent.click(screen.getByLabelText('Dark mode'))
  view.unmount()
  render(<App />)
  fireEvent.click(screen.getByLabelText('Light mode'))
  expect(localStorage.getItem('wort-theme')).toBe('light')
  route('phrases')
  fireEvent.change(screen.getByLabelText('Search phrases'), {
    target: { value: 'Can I help you?' },
  })
  fireEvent.click(screen.getByRole('button', { name: /Practice *phrases/ }))
  expect(await screen.findByText(/1 selected phrase/)).toBeTruthy()
  route('exercises')
  expect(screen.getByLabelText('Exercise')).toBeTruthy()
})
test.each([-1, 0, 1])('due time boundary with offset %i ms', (offset) => {
  vi.useFakeTimers()
  const start = new Date(2026, 2, 29, 1, 55).getTime()
  const p = review(empty, 1, 2, start)
  vi.setSystemTime(p.entries[1].next + offset)
  localStorage.setItem(storageKey, JSON.stringify(p))
  route('daily-review')
  render(<App />)
  expect(Boolean(screen.queryByText(/1 due/))).toBe(offset >= 0)
  act(() => {
    vi.advanceTimersByTime(30000)
  })
  expect(screen.getByText(/1 due/)).toBeTruthy()
})
test('learn new words opens an unstudied selection', async () => {
  route('daily-review')
  render(<App />)
  fireEvent.click(screen.getByText('Learn new words'))
  expect(await screen.findByText(/Unstudied words/)).toBeTruthy()
})
