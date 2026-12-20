import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Study } from '../src/study/Study'
import { empty, words, phrases, review, type Item } from '../src/model'
import { sessionKey } from '../src/study/session'

const fall = words.find((w) => w.de === 'der Fall')!
const button = (name: string | RegExp) => screen.getByRole('button', { name })
function setup(items: Item[] = [fall], daily = false, initial = empty) {
  const learn = vi.fn()
  const user = userEvent.setup()
  function Harness() {
    const [p, update] = useState(initial)
    return (
      <Study
        p={p}
        update={update}
        daily={daily}
        scope={daily ? null : { items, phrases: 'german' in items[0] }}
        due={daily ? items : []}
        next={0}
        learn={learn}
      />
    )
  }
  const view = render(<Harness />)
  const click = (name: string | RegExp) => user.click(button(name))
  async function exercise(mode: string) {
    await click('Exercises')
    await user.selectOptions(screen.getByLabelText('Exercise'), mode)
    await click('Start exercise')
  }
  return { ...view, user, click, exercise, learn }
}

test('the progress bar tracks the current question before and after reveal, including 4/5', async () => {
  const { click, user } = setup(words.slice(0, 5))
  await click('Start practice')
  const progress = () =>
    screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Current question' })
  for (let i = 1; i <= 5; i++) {
    expect(progress().value / progress().max).toBe(i / 5)
    await click('Reveal answer')
    expect(progress().value).toBe(i)
    await user.keyboard('3')
  }
  expect(screen.getByText('5 reviewed')).toBeTruthy()
  expect(screen.queryByText('Undo rating')).toBeNull()
  expect(screen.getByText('5 / 20 answers')).toBeTruthy()
})

test('a wrong article shows the full spoken correction once and retry counts as another answer', async () => {
  const { click } = setup()
  await click('Exercises')
  // Keep just the article question in this mixed exercise.
  vi.spyOn(Math, 'random').mockReturnValue(0.99)
  await click('Start exercise')
  await click('das')
  expect(screen.getByText('Incorrect')).toBeTruthy()
  expect(screen.getAllByText('der Fall')).toHaveLength(1)
  expect(button('Pronounce der Fall')).toBeTruthy()
  expect(screen.queryByText(/Retry at the end/)).toBeNull()
  await click('Continue')
  expect(screen.getByText('0 of 1 correct')).toBeTruthy()
  await click('Retry 1 missed')
  await click('der')
  expect(screen.getByText('Correct!')).toBeTruthy()
  await click('Continue')
  expect(screen.getByText('1 of 1 correct')).toBeTruthy()
  expect(screen.getByText('2 / 20 answers')).toBeTruthy()
  expect(localStorage.getItem(sessionKey(false))).toBeNull()
})

test('pause retains a draft, replacing it starts fresh and resuming graded work never scores twice', async () => {
  const { exercise, user, click } = setup()
  await exercise('Plural → Singular')
  const input = () => screen.getByLabelText<HTMLInputElement>('Your answer')
  await user.type(input(), '   ')
  expect((button('Check answer') as HTMLButtonElement).disabled).toBe(true)
  await user.clear(input())
  await user.type(input(), 'Fall')
  await click('Pause')
  await click('Start exercise')
  expect(within(screen.getByRole('dialog')).getByText(/question 1 of 1/)).toBeTruthy()
  await click('Keep paused')
  await click('Resume')
  expect(input().value).toBe('Fall')
  await click('Pause')
  await click('Start exercise')
  await click('Start new')
  expect(input().value).toBe('')
  await user.type(input(), 'Fall{Enter}')
  expect(screen.getByText('Incorrect')).toBeTruthy()
  await click('Pause')
  await click('Resume')
  await click('Continue')
  expect(screen.getByText('1 / 20 answers')).toBeTruthy()
})

test.each([
  ['German → English', fall, 'case', 'en'],
  ['English → German', fall, 'der Fall', 'de'],
  ['German → English', phrases[0], phrases[0].en, 'en'],
  [
    'English → German',
    phrases.find((w) => w.german.shared)!,
    phrases.find((w) => w.german.shared)!.de,
    'de',
  ],
] as const)(
  'typed %s for item %# checks the answer and input language',
  async (mode, item, answer, lang) => {
    const { exercise, user, click } = setup([item])
    await exercise(mode)
    const input = screen.getByLabelText('Your answer')
    expect(input.lang).toBe(lang)
    await user.type(input, answer)
    await click('Check answer')
    expect(screen.getByText('Correct!')).toBeTruthy()
    await click('Continue')
    expect(screen.getByText('1 of 1 correct')).toBeTruthy()
  },
)

test.each([
  ['My answer is equivalent', 1],
  ['Needs work', 0],
] as const)('alternate wording waits for “%s” before scoring', async (choice, score) => {
  const { exercise, user, click } = setup()
  await exercise('German → English')
  await user.type(screen.getByLabelText('Your answer'), 'occurrence{Enter}')
  expect(screen.getByText('Example answer')).toBeTruthy()
  expect(screen.queryByText('Incorrect')).toBeNull()
  await click('Pause')
  expect(screen.getByText('0 / 20 answers')).toBeTruthy()
  await click('Resume')
  await click(choice)
  expect(screen.getByText(score + ' of 1 correct')).toBeTruthy()
  expect(screen.getByText('1 / 20 answers')).toBeTruthy()
})

test('a missed item can be retried even when no scheduled reviews are due', async () => {
  const { click, user } = setup([], true, review(empty, fall.rank, 0))
  expect(screen.getByText('Review your mistakes')).toBeTruthy()
  await click(/Previous mistakes/)
  expect(screen.getByRole('heading', { name: 'case, instance, fall' })).toBeTruthy()
  await user.type(screen.getByLabelText('Your answer'), 'der Fall{Enter}')
  await click('Continue')
  expect(screen.getByText('2 / 20 answers')).toBeTruthy()
})

test('an ineligible scope does not allow an empty exercise', async () => {
  const { click } = setup([words[1]])
  await click('Exercises')
  expect(screen.getByRole('status').textContent).toMatch(/No matching items/)
  expect(screen.queryByText('Start exercise')).toBeNull()
})

test('after a reload, review and practice restore their own unfinished sessions', async () => {
  const practice = setup()
  await practice.exercise('Plural → Singular')
  await practice.user.type(screen.getByLabelText('Your answer'), 'der Fa')
  practice.unmount()
  const reviewPage = setup([words[1]], true)
  expect(screen.queryByText('Resume')).toBeNull()
  await reviewPage.click('Start review')
  await reviewPage.user.type(screen.getByLabelText('Your answer'), 'to be{Enter}')
  reviewPage.unmount()
  const reopened = setup()
  await reopened.click('Resume')
  expect(screen.getByLabelText<HTMLInputElement>('Your answer').value).toBe('der Fa')
  reopened.unmount()
  const daily = setup([words[1]], true)
  await daily.click('Resume')
  expect(screen.getByText('to be')).toBeTruthy()
  expect(screen.queryByText('Reveal answer')).toBeNull()
})

test('corrupt saved data and a full store do not prevent finishing a session', async () => {
  localStorage.setItem(sessionKey(false), 'invalid')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
  const { click } = setup()
  expect(screen.queryByText('Resume')).toBeNull()
  await click('Start practice')
  expect(screen.getByRole('alert').textContent).toMatch(/Session recovery/)
  await click('Reveal answer')
  await click(/Got it/)
  expect(screen.getByText('1 reviewed')).toBeTruthy()
})

test('verb questions give the English cue, full spoken conjugation and grammar note', async () => {
  const verb = words.find((w) => w.de === 'greifen')!
  const { exercise, click } = setup([verb])
  vi.spyOn(Math, 'random').mockReturnValue(0.99)
  await exercise('Verb conjugations')
  expect(screen.getByText(/Present tense · greifen – to grab/)).toBeTruthy()
  await click('greife')
  expect(button('Pronounce ich greife')).toBeTruthy()
  expect(screen.getAllByText('ich greife')).toHaveLength(1)
  expect(screen.getByText(verb.verbs[0].pattern)).toBeTruthy()
})

test('flip by tapping the face or pressing Space without recording an answer, including audio', async () => {
  const { user, click } = setup()
  await click('Start practice')
  await user.click(screen.getByRole('heading', { name: 'der Fall' }))
  expect(screen.getByText('The case served as an example.')).toBeTruthy()
  await user.click(screen.getByText('Examples and notes'))
  await click('Pronounce Der Fall diente als Beispiel.')
  expect(button('Flip back')).toBeTruthy()
  await click('Flip back')
  expect(screen.queryByText('The case served as an example.')).toBeNull()
  await user.keyboard(' ')
  expect(button('Flip back')).toBeTruthy()
  await user.keyboard(' ')
  expect(button('Reveal answer')).toBeTruthy()
  await click('Pause')
  expect(screen.getByText('0 / 20 answers')).toBeTruthy()
})
test('Hard keeps the original progress and limits extra practice to one repeat', async () => {
  const { click } = setup()
  await click('Start practice')
  await click('Reveal answer')
  await click(/Hard/)
  expect(screen.queryByText('Try again')).toBeNull()
  expect(screen.queryByText('Undo rating')).toBeNull()
  expect(screen.getByText('Extra practice · 1 / 1')).toBeTruthy()
  expect(
    screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Current question' }).max,
  ).toBe(1)
  await click('Reveal answer')
  await click(/Again/)
  expect(screen.getByText('Session complete')).toBeTruthy()
  expect(screen.getByText('2 / 20 answers')).toBeTruthy()
  expect(button('Retry 1 difficult')).toBeTruthy()
})
test('grammar focus uses a missed article and tracks first and second attempts separately', async () => {
  const p = review(empty, fall.rank, 0, Date.now(), {
    mode: 'Noun articles',
    prompt: '___ Fall · ' + fall.en,
  })
  const { click, user } = setup([], true, p)
  await click('Grammar 1')
  await click('das')
  await click('Continue')
  expect(screen.getByText('Second chance')).toBeTruthy()
  await click('Pause')
  await click('Resume')
  expect(screen.getByText('Give the noun with its article')).toBeTruthy()
  await user.type(screen.getByLabelText('Your answer'), 'der Fall{Enter}')
  await click('Continue')
  expect(screen.getByText('0%')).toBeTruthy()
  expect(screen.getByText('1 of 1 improved on the second try')).toBeTruthy()
  expect(screen.getByText('3 / 20 answers')).toBeTruthy()
})

test('skip, pause and recover a translation without grading a hint or doubling the miss', async () => {
  const { click, user } = setup([fall], true)
  await click('Start review')
  await click('Show a hint')
  await click('More help')
  await click('I don’t know')
  expect(screen.getByText('Correct answer')).toBeTruthy()
  expect(screen.queryByText('My answer is equivalent')).toBeNull()
  await click('Pause')
  await click('Resume')
  await click('Continue')
  expect(screen.getByText('Second chance')).toBeTruthy()
  await user.type(screen.getByLabelText('Your answer'), 'case{Enter}')
  await click('Continue')
  expect(screen.getByText('0%')).toBeTruthy()
  expect(screen.getByText('100%')).toBeTruthy()
  expect(screen.getByText('1 recovered')).toBeTruthy()
  expect(screen.getByText('2 / 20 answers')).toBeTruthy()
})
test('review settings limit the combined session and the forecast starts collapsed', async () => {
  const { click, user } = setup(words.slice(0, 7), true)
  expect(screen.getByText(/Upcoming reviews/).closest('details')?.open).toBe(false)
  await user.click(screen.getByText(/Session settings/))
  await click('5')
  await click('Start review')
  expect(
    screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Current question' }).max,
  ).toBe(5)
})
test('a transcription can be replayed and typed without exposing the answer first', async () => {
  const { click, user } = setup([fall], true)
  await click('Transcription 1')
  expect(screen.queryByText('der Fall')).toBeNull()
  await click('Play German audio')
  expect(screen.getByRole('alert').textContent).toContain('German audio unavailable')
  await user.type(screen.getByLabelText('Your answer'), 'der Fall{Enter}')
  expect(screen.getByText('Correct!')).toBeTruthy()
})

test('typing batches writes and page hide flushes the latest unfinished draft', async () => {
  const practice = setup()
  await practice.exercise('Plural → Singular')
  const write = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem')
  await practice.user.type(screen.getByLabelText('Your answer'), 'der Fa')
  const sessions = () => write.mock.calls.filter(([key]) => key === sessionKey(false))
  expect(sessions()).toHaveLength(0)
  window.dispatchEvent(new Event('pagehide'))
  expect(sessions()).toHaveLength(1)
  expect(localStorage.getItem(sessionKey(false))).toContain('"answer":"der Fa"')
})
