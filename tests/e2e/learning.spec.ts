import { test, expect, type Locator, type Page } from '@playwright/test'

async function press(target: Locator) {
  if (test.info().project.use.hasTouch) await target.tap()
  else await target.click()
}
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
async function navigate(page: Page, name: string) {
  await press(page.getByRole('navigation').getByRole('link', { name }))
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    name === 'Review' ? 'Daily review' : name,
  )
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
}
async function startExercise(page: Page, mode: string) {
  await press(button(page, 'Exercises'))
  await page.getByLabel('Exercise', { exact: true }).selectOption({ label: mode })
  await press(button(page, 'Start exercise'))
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('article[data-item]')).toHaveCount(25)
})

for (const collection of ['Words', 'Phrases']) {
  test(
    collection + ' keeps the same Back to top tap target through automatic loading',
    async ({ page }) => {
      if (collection === 'Phrases') await navigate(page, collection)
      const top = button(page, 'Back to top')
      const rows = page.locator('article[data-item]')
      await expect(top).toBeHidden()
      const bottom = () =>
        page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await bottom()
      await expect(rows).toHaveCount(50)
      await expect(top).toBeInViewport({ ratio: 1 })
      const point = await top.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })
      if (test.info().project.use.hasTouch) {
        const nav = await page.getByRole('navigation').boundingBox()
        expect(point.y + 24).toBeLessThan(nav!.y)
      }
      await bottom()
      await expect(rows).toHaveCount(75)
      await expect(button(page, 'Load 25 more')).toHaveCount(1)
      // Use the original coordinates. Locator.tap() would follow a moving button.
      if (test.info().project.use.hasTouch) await page.touchscreen.tap(point.x, point.y)
      else await page.mouse.click(point.x, point.y)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
      await expect(top).toBeHidden()
      await expect(page.getByRole('heading', { name: collection, exact: true })).toBeFocused()
      await expect(rows).toHaveCount(75)
    },
  )
}

test('scrolling to the bottom adds 25 words and back to top restores the search bar', async ({
  page,
}) => {
  // Exercise a full batch and a final partial batch.
  const search = page.getByLabel('Search words')
  await search.fill('the')
  await search.blur()
  await expect(page.getByText('25 of 61')).toBeVisible()
  const bottom = () =>
    page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const rows = page.locator('article[data-item]')
  await bottom()
  await expect(rows).toHaveCount(50)
  await bottom()
  await expect(rows).toHaveCount(61)
  await expect(button(page, /^Load .* more/)).toHaveCount(0)
  await press(button(page, 'Back to top'))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByLabel('Search words')).toBeInViewport()
})

test('inline details, hidden English and a saved favorite', async ({ page }) => {
  await page.getByLabel('Search words').fill('der Fall')
  await expect(page.locator('article[data-item]')).toHaveCount(1)
  await press(button(page, 'Favorite'))
  await press(button(page, 'Hide English'))
  await press(button(page, 'Details for der Fall'))
  await press(page.getByText('Common expressions', { exact: true }))
  await expect(page.getByText('auf jeden Fall', { exact: true })).toBeVisible()
  await expect(page.getByText('in any case', { exact: true })).toHaveCount(0)
  await press(button(page, 'Reveal translation for der Fall'))
  await expect(page.getByText('in any case', { exact: true })).toBeVisible()
  await fits(page)
  await page.reload()
  await expect(page.getByLabel('Search words')).toHaveValue('der Fall')
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('case, instance, fall')).toHaveCount(0)
  await press(button(page, 'Show English'))
  await press(button(page, 'Clear search'))
  await expect(page.locator('article[data-item]')).toHaveCount(25)
  await press(button(page, 'Favorites'))
  await expect(page.locator('article[data-item]')).toHaveCount(1)
  await expect(page.getByText('case, instance, fall')).toBeVisible()
})

test('status filters persist after reload and reset restores all words', async ({ page }) => {
  const statuses = page.getByLabel('Learning status', { exact: true })
  await statuses.nth(0).selectOption('Mastered')
  await statuses.nth(1).selectOption('Learning')
  await press(button(page, 'Filters and sorting'))
  const dialog = page.getByRole('dialog')
  await press(dialog.getByText('Mastered', { exact: true }))
  await press(dialog.getByText('Learning', { exact: true }))
  await fits(page)
  await press(button(page, 'Show 998 words'))
  await page.reload()
  await expect(page.getByText('25 of 998')).toBeVisible()
  await press(button(page, 'Reset all'))
  await expect(page.getByText('25 of 1000')).toBeVisible()
  await expect(statuses.first()).toHaveValue('Mastered')
})

test('formal phrases carry through to typed translation and daily progress', async ({ page }) => {
  await navigate(page, 'Phrases')
  await page.getByLabel('Search phrases').fill('How are you?')
  await press(button(page, 'Formal · Sie'))
  await expect(page.getByText('Wie geht es Ihnen?', { exact: true })).toBeVisible()
  await expect(page.getByText('Wie geht’s dir?', { exact: true })).toHaveCount(0)
  await fits(page)
  await press(button(page, /^Practice/))
  await startExercise(page, 'English → German')
  await expect(page.getByRole('heading', { name: 'How are you?' })).toBeVisible()
  await page.getByLabel('Your answer').fill('Wie geht es Ihnen')
  await press(button(page, 'Check answer'))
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
  await page.getByLabel('Search words').fill('der Fall')
  await press(button(page, /^Practice/))
  await startExercise(page, 'Plural → Singular')
  const input = page.getByLabel('Your answer')
  await input.fill('Fall')
  await press(button(page, 'Pause'))
  await press(button(page, 'Start exercise'))
  await expect(page.getByRole('dialog')).toContainText('question 1 of 1')
  await press(button(page, 'Keep paused'))
  await page.reload()
  await press(button(page, 'Resume'))
  await expect(input).toHaveValue('Fall')
  await press(button(page, 'Check answer'))
  await expect(page.getByText('Incorrect', { exact: true })).toBeVisible()
  await expect(page.getByText('der Fall', { exact: true })).toHaveCount(1)
  await expect(button(page, 'Pronounce der Fall')).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('0 of 1 correct')).toBeVisible()
  await navigate(page, 'Review')
  await expect(page.getByText('1 missed on the last attempt')).toBeVisible()
  await press(button(page, 'Retry now'))
  await expect(page.getByRole('heading', { name: 'der Fall' })).toBeVisible()
  await press(button(page, 'Reveal answer'))
  await press(button(page, /Good/))
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Retry now')).toHaveCount(0)
  await expect(page.getByText('No scheduled reviews due')).toBeVisible()
})

test('five flashcards, progress, undo and a saved personal goal', async ({ page }) => {
  await navigate(page, 'Progress')
  await press(button(page, 'Edit goal'))
  await page.getByLabel('Answers per day').fill('5')
  await press(button(page, 'Save goal'))
  await navigate(page, 'Practice')
  await press(button(page, '5'))
  await press(button(page, 'Start practice'))
  const bar = page.getByRole('progressbar', { name: 'Current question' })
  for (let i = 1; i <= 5; i++) {
    await expect(bar).toHaveAttribute('max', '5')
    await expect(bar).toHaveAttribute('value', String(i))
    await press(button(page, 'Reveal answer'))
    await fits(page)
    await press(button(page, /Good/))
  }
  await expect(page.getByText('Daily goal reached')).toBeVisible()
  await press(button(page, 'Undo rating'))
  await expect(bar).toHaveAttribute('value', '5')
  await press(button(page, /Good/))
  await navigate(page, 'Progress')
  await page.reload()
  await expect(page.getByText('5 / 5 answers')).toBeVisible()
})

test('a due word is reviewed once and stays scheduled after a reload', async ({ page }) => {
  await page.getByLabel('Search words').fill('der Fall')
  await page.getByLabel('Learning status', { exact: true }).selectOption('Learning')
  await navigate(page, 'Review')
  await press(button(page, 'Start review'))
  await expect(page.getByRole('heading', { name: 'der Fall' })).toBeVisible()
  await press(button(page, 'Reveal answer'))
  await expect(page.getByText('case, instance, fall', { exact: true })).toBeVisible()
  await press(button(page, /Good/))
  await expect(page.getByText('1 reviewed')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No scheduled reviews due')).toBeVisible()
  await expect(page.getByText(/Next review ·/)).toBeVisible()
  await expect(page.getByText('1 / 20 answers')).toBeVisible()
})

test('an exported backup restores a favorite after it is removed', async ({ page }, info) => {
  await page.getByLabel('Search words').fill('der Fall')
  await press(button(page, 'Favorite'))
  await navigate(page, 'Progress')
  const download = page.waitForEvent('download')
  await press(button(page, 'Export JSON'))
  const path = info.outputPath('backup.json')
  await (await download).saveAs(path)
  await navigate(page, 'Words')
  await press(button(page, 'Favorite'))
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'false')
  await navigate(page, 'Progress')
  page.once('dialog', async (dialog) => {
    await dialog.accept()
  })
  await page.getByLabel('Import JSON').setInputFiles(path)
  await expect(page.getByText('Backup imported.')).toBeVisible()
  await page.reload()
  await navigate(page, 'Words')
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'true')
})
