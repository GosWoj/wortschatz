import { ratingText } from '../src/study/Flashcard'
import { verbCards } from '../src/study/drills'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { vi, test, expect } from 'vitest'
import { Sound } from '../src/shared/shared'
import { Feedback } from '../src/study/Feedback'
import { questions } from '../src/study/practice'
import { words, empty, review } from '../src/model'

function speech() {
  const speak = vi.fn<(utterance: { onerror: (event: { error: string }) => void }) => void>()
  const cancel = vi.fn()
  vi.stubGlobal('speechSynthesis', {
    speak,
    cancel,
    getVoices: () => [{ lang: 'en-GB' }, { lang: 'de-DE' }],
  })
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string
      constructor(text: string) {
        this.text = text
      }
    },
  )
  return { speak, cancel }
}
test.each([
  ['Noun articles', 'der Fall', 'de-DE'],
  ['German → English', 'case, instance, fall', 'en-GB'],
])('feedback for %s plays the complete solution in its own language', (mode, text, lang) => {
  const { speak, cancel } = speech()
  const card = questions(
    words.find((w) => w.de === 'der Fall')!,
    mode,
  )[0]
  render(
    <Feedback
      card={card}
      correct
      compare={false}
      answer={card.answer}
      english={lang === 'en-GB'}
    />,
  )
  expect(screen.getAllByText(text)).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Pronounce ' + text }))
  expect(cancel).toHaveBeenCalledOnce()
  expect(speak).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ text, lang, voice: { lang } }),
  )
})
test('unavailable speech shows a dismissible warning instead of throwing', () => {
  vi.stubGlobal('speechSynthesis', undefined)
  render(<Sound value="das Haus" />)
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByRole('alert').textContent).toMatch(/German audio unavailable/)
  fireEvent.click(screen.getByRole('alert'))
  expect(screen.queryByRole('alert')).toBeNull()
})
test('interrupted speech is harmless but a voice failure warns the learner', () => {
  const { speak } = speech()
  render(<Sound value="hello" lang="en" />)
  fireEvent.click(screen.getByRole('button'))
  const utterance = speak.mock.calls[0][0]
  void act(() => utterance.onerror({ error: 'interrupted' }))
  expect(screen.queryByRole('alert')).toBeNull()
  void act(() => utterance.onerror({ error: 'voice-unavailable' }))
  expect(screen.getByRole('alert').textContent).toMatch(/English audio unavailable/)
})
test('replay cancels active speech before starting another utterance', () => {
  const { speak, cancel } = speech()
  render(<Sound value="die Fälle" />)
  const play = screen.getByRole('button')
  fireEvent.click(play)
  fireEvent.click(play)
  expect(speak).toHaveBeenCalledTimes(2)
  expect(cancel.mock.invocationCallOrder[1]).toBeGreaterThan(speak.mock.invocationCallOrder[0])
  expect(cancel.mock.invocationCallOrder[1]).toBeLessThan(speak.mock.invocationCallOrder[1])
})
test('a different missed person keeps the rating preview due soon', () => {
  const verb = words.find((w) => w.de === 'gehen')!
  const cards = verbCards(verb)
  const missed = cards.find((c) => c.answer === 'bist gegangen')!
  const other = cards.find((c) => c.answer === 'bin gegangen')!
  const p = review(empty, verb.rank, 0, 100, { ...missed, mode: 'Verb forms' })
  expect(ratingText(2, other, p.entries[verb.rank])).toBe('Review soon')
  expect(ratingText(2, missed, p.entries[verb.rank])).toBe('Tomorrow')
})
