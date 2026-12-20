import { test, expect } from '@playwright/test'
import {
  openLibrary,
  press,
  button,
  navigate,
  fits,
  reachable,
  tapHere,
  typeText,
  choose,
  scrollToControl,
  startExercise,
} from './helpers'
test.beforeEach(openLibrary)
test('formal phrases carry through to typed translation and daily progress', async ({ page }) => {
  await navigate(page, 'Phrases')
  await typeText(page.getByLabel('Search phrases'), 'How are you?')
  await press(button(page, 'Formal · Sie'))
  await expect(page.getByText('Learning history')).toHaveCount(0)
  await expect(page.getByText('Wie geht es Ihnen?', { exact: true })).toBeVisible()
  await expect(page.getByText('Wie geht’s dir?', { exact: true })).toHaveCount(0)
  await fits(page)
  await press(button(page, /^Practice/))
  await startExercise(page, 'English → German')
  await expect(page.getByRole('heading', { name: 'How are you?' })).toBeVisible()
  const answer = page.getByLabel('Your answer')
  const size = page.viewportSize()!
  await press(answer)
  if (test.info().project.use.hasTouch)
    await page.setViewportSize({ ...size, height: size.height - 285 })
  await reachable(answer)
  await reachable(button(page, 'Check answer'))
  await page.keyboard.type('Wie geht es Ihnen')
  await reachable(answer)
  await tapHere(button(page, 'Check answer'))
  if (test.info().project.use.hasTouch) await page.setViewportSize(size)
  await expect(page.getByText('Correct!', { exact: true })).toBeVisible()
  await expect(button(page, 'Pronounce Wie geht es Ihnen?')).toBeVisible()
  await fits(page)
  await press(button(page, 'Continue'))
  await expect(page.getByText('1 of 1 correct')).toBeVisible()
  await navigate(page, 'Progress')
  await expect(page.getByText('1 / 20 answers')).toBeVisible()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
})

test('a paused singular drill survives reload and a missed article reaches Review', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await startExercise(page, 'Plural → Singular')
  const input = page.getByLabel('Your answer')
  await typeText(input, 'Fall')
  await press(button(page, 'Pause'))
  await press(button(page, 'Start exercise'))
  await expect(page.getByRole('dialog')).toContainText('question 1 of 1')
  await press(button(page, 'Keep paused'))
  await page.reload()
  await press(button(page, 'Resume'))
  await expect(input).toHaveValue('Fall')
  await tapHere(button(page, 'Check answer'))
  await expect(page.getByText('Incorrect', { exact: true })).toBeVisible()
  await expect(page.getByText('der Fall', { exact: true })).toHaveCount(1)
  await expect(button(page, 'Pronounce der Fall')).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('0 of 1 correct')).toBeVisible()
  await navigate(page, 'Review')
  await press(button(page, 'Previous mistakes 1'))
  await expect(page.getByRole('heading', { name: /die Fälle/ })).toBeVisible()
  await typeText(input, 'Fall')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Continue'))
  await expect(page.getByText('Second chance')).toBeVisible()
  await typeText(input, 'der Fall')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Continue'))
  await expect(page.getByText('1 of 1 improved on the second try')).toBeVisible()
  await expect(page.getByText('3 / 20 answers')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Previous mistakes 0')).toBeDisabled()
  await expect(page.getByText('No scheduled reviews due')).toBeVisible()
})

test('five flashcards, stable progress and a saved personal goal', async ({ page }) => {
  await navigate(page, 'Progress')
  await press(button(page, 'Edit goal'))
  const goal = page.getByLabel('Answers per day')
  await press(goal)
  await goal.clear()
  await goal.pressSequentially('5')
  await press(button(page, 'Save goal'))
  await navigate(page, 'Practice')
  await press(button(page, '5'))
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  const bar = page.getByRole('progressbar', { name: 'Current question' })
  for (let i = 1; i <= 5; i++) {
    await expect(bar).toHaveAttribute('max', '5')
    await expect(bar).toHaveAttribute('value', String(i))
    await press(button(page, 'Reveal answer'))
    await fits(page)
    await press(button(page, /Got it/))
  }
  await expect(page.getByText('Daily goal reached')).toBeVisible()
  await expect(button(page, 'Undo rating')).toHaveCount(0)
  await navigate(page, 'Progress')
  await page.reload()
  await expect(page.getByText('5 / 5 answers')).toBeVisible()
})

test('flip the card in both directions and recover a difficult word after resuming', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const face = page.locator('.flash-face')
  // Compare rendered dimensions and colours in CSS pixels. Fractional
  // device scaling can rasterise identical text differently after a tap.
  const layout = () =>
    face.evaluate((root) =>
      [root, ...root.querySelectorAll('h2,span,button')].map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        const { color, backgroundColor, fontSize, fontWeight } = getComputedStyle(element)
        return {
          text: element.textContent,
          x: Math.round(x),
          y: Math.round(y - root.getBoundingClientRect().y),
          width: Math.round(width),
          height: Math.round(height),
          color,
          backgroundColor,
          fontSize,
          fontWeight,
        }
      }),
    )
  const front = await layout()
  await tapHere(page.getByRole('heading', { level: 2, name: /der Fall/ }))
  await press(page.getByText('Examples and notes'))
  await expect(page.getByText('The case served as an example.')).toBeVisible()
  await expect(button(page, 'Pronounce Der Fall diente als Beispiel.')).toBeVisible()
  await fits(page)
  await press(button(page, 'Flip back'))
  await expect(page.getByText('The case served as an example.')).toHaveCount(0)
  await expect.poll(layout).toEqual(front)
  await press(button(page, 'Reveal answer'))
  await press(button(page, /Hard/))
  await expect(page.getByText('Try again')).toHaveCount(0)
  await expect(page.getByText(/Extra practice · 1 \//)).toBeVisible()
  await press(button(page, 'Pause'))
  await expect(page.getByText('1 / 20 answers')).toBeVisible()
  await page.reload()
  await press(button(page, 'Resume'))
  await expect(page.getByText('Try again')).toHaveCount(0)
  await expect(page.getByText(/Extra practice · 1 \//)).toBeVisible()
  await press(button(page, 'Reveal answer'))
  await press(button(page, /Got it/))
  await expect(page.getByText('1 of 1 improved on the second try')).toBeVisible()
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
})

test('mixed flashcards alternate directions and reinsert an Again card after three others', async ({
  page,
}) => {
  await navigate(page, 'Practice')
  await choose(page.getByLabel('Practice mode', { exact: true }), 'Mixed directions')
  await press(button(page, '5'))
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  const prompt = page.getByRole('heading', { level: 2 })
  const initial = await prompt.textContent()
  const directions = []
  for (let i = 0; i < 6; i++) {
    if (i === 4) {
      await expect(page.getByText('Try again')).toHaveCount(0)
      await expect(page.getByText(/Extra practice · 1 \//)).toBeVisible()
      await expect(prompt).toHaveText(initial!)
    } else directions.push(await page.getByText(/^Translate into (English|German)$/).innerText())
    await press(button(page, 'Reveal answer'))
    await press(button(page, i === 0 ? /Again/ : /Got it/))
  }
  expect(new Set(directions).size).toBe(2)
  expect(directions).toHaveLength(5)
  for (let i = 1; i < directions.length; i++) expect(directions[i]).not.toBe(directions[i - 1])
  await expect(page.getByText('80%', { exact: true })).toBeVisible()
  await expect(page.getByText('6 / 20 answers')).toBeVisible()
})
test('sentence gaps reveal the spoken original and keep the first round separate', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'anfangen')
  await press(button(page, /^Practice/))
  await choose(page.getByLabel('Practice mode', { exact: true }), 'Sentence gaps')
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await expect(page.getByText('Ich ___ mit der Arbeit an.')).toBeVisible()
  await press(button(page, 'Show a hint'))
  await expect(page.getByRole('status')).toContainText('Starts with')
  await press(button(page, 'Reveal answer'))
  await expect(button(page, 'Pronounce Ich fing mit der Arbeit an.')).toBeVisible()
  await fits(page)
  await tapHere(button(page, /Again/))
  await expect(page.getByRole('progressbar', { name: 'Current question' })).toHaveAttribute(
    'max',
    '1',
  )
  await press(button(page, 'Reveal answer'))
  await press(button(page, /Got it/))
  await expect(page.getByText('1 recovered')).toBeVisible()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
})
