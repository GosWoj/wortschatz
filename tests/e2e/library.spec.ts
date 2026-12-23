import { test, expect } from '@playwright/test'
import {
  openLibrary,
  press,
  button,
  navigate,
  fits,
  tapHere,
  typeText,
  choose,
  scrollDown,
  stubSpeech,
} from './helpers'
test.beforeEach(openLibrary)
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
  await typeText(search, 'the')
  await search.blur()
  await expect(page.getByText('25 of 61')).toBeVisible()
  const bottom = () =>
    page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const rows = page.locator('article[data-item]')
  await bottom()
  await expect(rows).toHaveCount(50)
  await bottom()
  await expect(rows).toHaveCount(61)
  await expect(page.getByText('61 of 61')).toHaveCount(0)
  await bottom()
  await expect(rows.last()).toBeInViewport()
  if (test.info().project.use.hasTouch) {
    const last = await rows.last().boundingBox()
    const topButton = await button(page, 'Back to top').boundingBox()
    expect(last!.y + last!.height).toBeLessThanOrEqual(topButton!.y)
  }
  await expect(button(page, /^Load .* more/)).toHaveCount(0)
  await press(button(page, 'Back to top'))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByLabel('Search words')).toBeInViewport()
})

test('Appearance gives each layout its own border without outlining the group', async ({
  page,
}) => {
  await press(button(page, 'Appearance'))
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Layout', exact: true })).toBeVisible()
  const group = dialog.getByRole('group', { name: 'Layout' })
  await expect(group).toHaveCSS('border-width', '0px')
  for (const name of ['Cards', 'List', 'Compact']) {
    await expect(group.getByRole('button', { name })).toHaveCSS('border-width', '1px')
  }
  await fits(page)
})

test('inline details, hidden English and a saved favorite', async ({ page }) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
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
  await choose(statuses.nth(0), 'Mastered')
  await choose(statuses.nth(1), 'Learning')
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

test('incremental scrolling loads the next batch without jumping to the bottom', async ({
  page,
}) => {
  const rows = page.getByRole('article')
  for (let i = 0; i < 15 && (await rows.count()) === 25; i++) {
    await scrollDown(page)
    await page.waitForTimeout(200)
  }
  await expect(rows).toHaveCount(50)
  await tapHere(button(page, 'Back to top'))
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
})

test('new phrase pronunciation requests the full formal wording and explains missing voices', async ({
  page,
}) => {
  await navigate(page, 'Phrases')
  await typeText(page.getByLabel('Search phrases'), 'Can I help you?')
  await press(button(page, 'Formal · Sie'))
  await expect(page.getByText('Learning history')).toHaveCount(0)
  const sound = button(page, 'Pronounce Kann ich Ihnen helfen?')
  await stubSpeech(page)
  await press(sound)
  await expect(page.locator('body')).toHaveAttribute(
    'data-speech',
    JSON.stringify(['Kann ich Ihnen helfen?', 'de-DE', 'de-DE']),
  )
  await page.evaluate(() => {
    window.speechSynthesis.getVoices = () => []
  })
  await press(sound)
  const warning = page.getByRole('alert')
  await expect(warning).toContainText('German audio unavailable')
  await press(warning)
  await expect(warning).toHaveCount(0)
})

test('word class and CEFR labels filter together, persist and toggle without expanding a word', async ({
  page,
}) => {
  const verb = button(page, 'Filter by word class: Verb').first()
  const a1 = button(page, 'Filter by CEFR level: A1').first()
  const count = page.locator('.paging [role=status]')
  await tapHere(verb)
  await expect(count).toHaveText('25 of 236')
  await expect(button(page, 'Details for sein')).toHaveAttribute('aria-expanded', 'false')
  await tapHere(a1)
  await expect(count).toHaveText('25 of 73')
  await expect(
    page.getByRole('article').filter({ has: button(page, 'Filter by word class: Verb') }),
  ).toHaveCount(25)
  await expect(
    page.getByRole('article').filter({ has: button(page, 'Filter by CEFR level: A1') }),
  ).toHaveCount(25)
  await fits(page)
  await page.reload()
  await expect(verb).toHaveAttribute('aria-pressed', 'true')
  await expect(a1).toHaveAttribute('aria-pressed', 'true')
  await press(button(page, 'Filters and sorting'))
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByLabel('Word class')).toHaveValue('Verb')
  await expect(sheet.getByLabel('CEFR level')).toHaveValue('A1')
  await press(button(page, 'Close filters'))
  await press(a1)
  await expect(count).toHaveText('25 of 236')
  await press(verb)
  await expect(count).toHaveText('25 of 1000')
})

test('expand a verb, compare tenses and reach all four spoken examples', async ({ page }) => {
  await typeText(page.getByLabel('Search words'), 'anfangen')
  await press(button(page, 'Details for anfangen'))
  const details = page.locator('article').filter({ has: button(page, 'Details for anfangen') })
  await expect(details.getByText('Learning history')).toHaveCount(0)
  for (const [name, form] of [
    ['Präsens', 'fängst an'],
    ['Perfekt · haben', 'hast angefangen'],
    ['Präteritum', 'fingst an'],
    ['Futur I', 'wirst anfangen'],
  ]) {
    const summary = details.locator('summary').filter({ hasText: name })
    await press(summary)
    await expect(details.getByText(form, { exact: true })).toBeVisible()
    await fits(page)
    await press(summary)
    await expect(details.getByText(form, { exact: true })).toBeHidden()
  }
  await press(details.getByText('Example sentences'))
  const examples = details.locator('.example').filter({ has: page.locator('b') })
  await expect(examples).toHaveCount(4)
  await expect(examples.first()).toContainText('Ich fange mit der Arbeit an.')
  for (const example of await examples.all())
    await expect(example.getByRole('button', { name: /Pronounce/ })).toBeVisible()
  await fits(page)
})
