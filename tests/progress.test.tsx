import { test, vi, expect } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Goal } from '../src/progress/Goal'
import { Dashboard } from '../src/progress/Progress'
import { empty, dateKey, review, phrases } from '../src/model'

test('over-target answers remain visible while the bar caps and resets at local midnight', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 1, 1, 23, 59, 55))
  render(<Goal p={{ ...empty, activity: { [dateKey(Date.now())]: 23 } }} />)
  const bar = screen.getByRole<HTMLProgressElement>('progressbar')
  expect(screen.getByText('23 / 20 answers')).toBeTruthy()
  expect(screen.getByText('Daily goal reached')).toBeTruthy()
  expect(bar.value).toBe(20)
  expect(screen.queryByText('Edit goal')).toBeNull()
  void act(() => vi.advanceTimersByTime(10000))
  expect(bar.value).toBe(0)
  expect(screen.getByText('0 / 20 answers')).toBeTruthy()
})

test('goal editing rejects invalid numbers, forgets cancelled edits and accepts the upper limit', async () => {
  const change = vi.fn()
  const user = userEvent.setup()
  render(<Goal p={{ ...empty, target: 30 }} change={change} />)
  await user.click(screen.getByText('Edit goal'))
  const input = () => screen.getByRole<HTMLInputElement>('spinbutton')
  for (const value of ['', '0', '-1', '1.5', '1001']) {
    fireEvent.change(input(), { target: { value } })
    fireEvent.submit(input().form!)
    expect(change).not.toHaveBeenCalled()
  }
  await user.click(screen.getByText('Cancel'))
  await user.click(screen.getByText('Edit goal'))
  expect(input().value).toBe('30')
  await user.clear(input())
  await user.type(input(), '1000{Enter}')
  expect(change).toHaveBeenCalledExactlyOnceWith(1000)
})

function dashboard(p = empty) {
  const restoreProgress = vi.fn()
  const show = vi.fn()
  render(<Dashboard p={p} update={vi.fn()} due={0} show={show} restoreProgress={restoreProgress} />)
  return { restoreProgress, show }
}
test('accuracy combines phrases and words, while studied counts stay separate', () => {
  const p = review(review(empty, 1, 2), phrases[0].rank, 0)
  const { show } = dashboard(p)
  expect(screen.getByText('50%')).toBeTruthy()
  for (const name of ['Words studied', 'Phrases studied']) {
    expect(screen.getByText(name).querySelector('h2')?.textContent).toBe('1')
  }
  fireEvent.click(screen.getByText(phrases[0].de))
  expect(show).toHaveBeenCalledWith(phrases[0].rank)
})

test('invalid, cancelled and confirmed backup imports cannot silently replace progress', async () => {
  const { restoreProgress } = dashboard()
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.stubGlobal('confirm', confirm)
  const input = screen.getByLabelText('Import JSON')
  async function upload(contents: string) {
    await act(async () => {
      fireEvent.change(input, { target: { files: [{ text: async () => contents }] } })
    })
  }
  await upload('{')
  expect(screen.getByText('Invalid backup. No changes made.')).toBeTruthy()
  expect(confirm).not.toHaveBeenCalled()
  const backup = review(empty, 1, 2)
  await upload(JSON.stringify(backup))
  expect(restoreProgress).not.toHaveBeenCalled()
  await upload(JSON.stringify(backup))
  expect(restoreProgress).toHaveBeenCalledExactlyOnceWith(backup)
  expect(screen.getByText('Backup imported.')).toBeTruthy()
})
