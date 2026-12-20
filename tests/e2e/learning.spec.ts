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
// Check the actual hit target before tapping. Locator actions can scroll automatically.
async function reachable(target: Locator) {
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return (
          r.top >= 0 &&
          r.bottom <= innerHeight &&
          [0.1, 0.5, 0.9].every((f) =>
            el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f)),
          )
        )
      }),
    )
    .toBe(true)
}
async function tapHere(target: Locator) {
  await reachable(target)
  const r = (await target.boundingBox())!
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2
  if (test.info().project.use.hasTouch) await target.page().touchscreen.tap(x, y)
  else await target.page().mouse.click(x, y)
}

async function typeText(target: Locator, text: string) {
  await press(target)
  await expect(target).toBeFocused()
  await target.pressSequentially(text)
  await expect(target).toHaveValue(text)
}

async function choose(select: Locator, label: string) {
  // Verify a real click reaches the control, even on Linux WebKit where
  // headless native select menus do not expose the :open state.
  await select.evaluate((el) =>
    el.addEventListener(
      'click',
      (event) => {
        if (event.isTrusted) el.setAttribute('data-picker-click', 'true')
      },
      { once: true },
    ),
  )
  await press(select)
  await expect(select).toHaveAttribute('data-picker-click', 'true')
  await expect(select).toBeFocused()
  if (!(process.platform === 'linux' && test.info().project.name === 'mobile')) {
    await expect.poll(() => select.evaluate((el) => el.matches(':open'))).toBe(true)
  }
  const keyboard = select.page().keyboard
  await keyboard.press('Escape')
  await keyboard.type(label.split(' ')[0].toLowerCase())
  await keyboard.press('Tab')
  await expect(select).toHaveValue(label)
}

async function scrollDown(page: Page) {
  if (test.info().project.name === 'android') {
    const c = await page.context().newCDPSession(page)
    try {
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
        c.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 160, y }] : [] })
      await touch('touchStart', 550)
      for (let y = 510; y >= 150; y -= 40) {
        await touch('touchMove', y)
        await page.waitForTimeout(16)
      }
      // Stop the finger before lifting it to avoid a momentum fling.
      await page.waitForTimeout(100)
      await touch('touchEnd')
    } finally {
      await c.detach()
    }
  } else if (test.info().project.use.hasTouch) {
    // Mobile WebKit cannot inject swipes or wheel events. Scroll in small steps
    // and still require an unobstructed touch target before tapping.
    await page.evaluate(() => window.scrollBy(0, 360))
  } else {
    await page.mouse.move(160, 260)
    await page.mouse.wheel(0, 420)
  }
}
async function scrollToControl(target: Locator) {
  // Chromium can return an empty rectangle during navigation. A zero bottom
  // would incorrectly skip scrolling to a control below the viewport.
  await expect
    .poll(() => target.evaluate((el) => el.getBoundingClientRect().height))
    .toBeGreaterThan(0)
  for (let i = 0; i < 12; i++) {
    if (await target.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight - 80)) break
    await scrollDown(target.page())
    await target.page().waitForTimeout(250)
  }
  await reachable(target)
}

async function startExercise(page: Page, mode: string) {
  await press(button(page, 'Exercises'))
  await choose(page.getByLabel('Exercise', { exact: true }), mode)
  await scrollToControl(button(page, 'Start exercise'))
  await tapHere(button(page, 'Start exercise'))
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('article[data-item]')).toHaveCount(25)
  // Font swaps can move the loading sentinel below the viewport after a scroll.
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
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
  await expect(button(page, /^Load .* more/)).toHaveCount(0)
  await press(button(page, 'Back to top'))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByLabel('Search words')).toBeInViewport()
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
  await press(button(page, 'Previous mistakes · 1'))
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
  await expect(button(page, 'Previous mistakes · 0')).toBeDisabled()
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

test('a due word is reviewed once and stays scheduled after a reload', async ({ page }) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await choose(page.getByLabel('Learning status', { exact: true }), 'Learning')
  await navigate(page, 'Review')
  await press(button(page, 'Start review'))
  await expect(page.getByRole('heading', { name: 'der Fall' })).toBeVisible()
  await typeText(page.getByLabel('Your answer'), 'case')
  await press(button(page, 'Check answer'))
  await expect(page.getByText('case, instance, fall', { exact: true })).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('1 reviewed')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No scheduled reviews due')).toBeVisible()
  await expect(page.getByText(/Next review ·/)).toBeVisible()
  await expect(page.getByText('1 / 20 answers')).toBeVisible()
})

test('an exported backup restores a favorite after it is removed', async ({ page }, info) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, 'Favorite'))
  await navigate(page, 'Progress')
  await scrollToControl(button(page, 'Export JSON'))
  const download = page.waitForEvent('download')
  await tapHere(button(page, 'Export JSON'))
  const path = info.outputPath('backup.json')
  await (await download).saveAs(path)
  await navigate(page, 'Words')
  await press(button(page, 'Favorite'))
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'false')
  await navigate(page, 'Progress')
  const confirmation = page.waitForEvent('dialog')
  const upload = page.getByText('Import JSON', { exact: true })
  await scrollToControl(upload)
  const picker = page.waitForEvent('filechooser')
  await tapHere(upload)
  const selection = (await picker).setFiles(path)
  const prompt = await confirmation
  expect(prompt.type()).toBe('confirm')
  expect(prompt.message()).toContain('Replace all progress')
  await prompt.accept()
  await selection
  await expect(page.getByText('Backup imported.')).toBeVisible()
  await page.reload()
  await navigate(page, 'Words')
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'true')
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
  // Stub the device boundary only. The real button must create a German utterance.
  await page.evaluate(() => {
    const engine = {
      cancel() {},
      getVoices: () => [{ lang: 'en-US' }, { lang: 'de-DE' }],
      speak(u: SpeechSynthesisUtterance) {
        document.body.dataset.speech = JSON.stringify([u.text, u.lang, u.voice?.lang])
      },
    }
    Object.defineProperty(window, 'speechSynthesis', { value: engine, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
      configurable: true,
    })
  })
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

test('flip the card in both directions and recover a difficult word after resuming', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await tapHere(page.getByRole('heading', { level: 2, name: /der Fall/ }))
  await press(page.getByText('Examples and notes'))
  await expect(page.getByText('The case served as an example.')).toBeVisible()
  await expect(button(page, 'Pronounce Der Fall diente als Beispiel.')).toBeVisible()
  await fits(page)
  await press(button(page, 'Flip back'))
  await expect(page.getByText('The case served as an example.')).toHaveCount(0)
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
  expect(directions[0]).not.toBe(directions[1])
  await expect(page.getByText('80%', { exact: true })).toBeVisible()
  await expect(page.getByText('6 / 20 answers')).toBeVisible()
})
test('review lets learners choose formal phrase mistakes even before they are due', async ({
  page,
}) => {
  await navigate(page, 'Phrases')
  await typeText(page.getByLabel('Search phrases'), 'Can I help you?')
  await press(button(page, /^Practice/))
  await startExercise(page, 'Informal → Formal')
  await typeText(page.getByLabel('Your answer'), 'Kann ich dir helfen?')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Needs work'))
  await navigate(page, 'Review')
  await expect(button(page, 'Previous mistakes · 1')).toBeEnabled()
  await expect(button(page, 'Grammar · 0')).toBeDisabled()
  await press(button(page, 'Everyday phrases · 1'))
  await expect(page.getByText('Informal → Formal', { exact: true })).toBeVisible()
  await typeText(page.getByLabel('Your answer'), 'Kann ich Ihnen helfen?')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Continue'))
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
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
test('review recommends an early mistake and offers a second chance after skipping', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await press(button(page, 'Reveal answer'))
  await press(button(page, /Again/))
  await navigate(page, 'Review')
  await expect(page.getByText('Review your mistakes')).toBeVisible()
  await tapHere(button(page, 'Start review'))
  await press(button(page, 'I don’t know'))
  await expect(page.getByText('Correct answer')).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('Second chance')).toBeVisible()
  await typeText(page.getByLabel('Your answer'), 'case')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Continue'))
  await expect(page.getByText('0%', { exact: true })).toBeVisible()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await expect(page.getByText('3 / 20 answers')).toBeVisible()
  await fits(page)
})
test('listening and transcription use German audio without showing the answer first', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await choose(page.getByLabel('Practice mode', { exact: true }), 'Listening')
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await page.evaluate(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'de-DE' }],
        cancel() {},
        speak(u: SpeechSynthesisUtterance) {
          document.body.dataset.played = u.lang + ' ' + u.text
        },
      },
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(public text: string) {}
      },
    })
  })
  for (const phase of ['Listen', 'Transcribe']) {
    await expect(page.getByText('der Fall', { exact: true })).toHaveCount(0)
    await press(button(page, 'Play German audio'))
    await expect(page.locator('body')).toHaveAttribute('data-played', 'de-DE der Fall')
    if (phase === 'Listen') {
      await press(button(page, 'Reveal answer'))
      await expect(page.getByText('case, instance, fall')).toBeVisible()
      await press(button(page, /Got it/))
      await navigate(page, 'Review')
      await page.evaluate(() => delete document.body.dataset.played)
      await press(button(page, 'Transcription · 1'))
    }
  }
  await typeText(page.getByLabel('Your answer'), 'der Fall')
  await press(button(page, 'Check answer'))
  await expect(page.getByText('Correct!')).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
})

test('verb review moves from choosing a conjugation to typing one', async ({ page }) => {
  await typeText(page.getByLabel('Search words'), 'anfangen')
  await choose(page.getByLabel('Learning status', { exact: true }), 'Learning')
  await navigate(page, 'Review')
  const forms: Record<string, string[]> = {
    Präsens: ['fange an', 'fängst an', 'fängt an', 'fangen an', 'fangt an', 'fangen an'],
    Perfekt: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'].map((f) => f + ' angefangen'),
    Präteritum: ['fing an', 'fingst an', 'fing an', 'fingen an', 'fingt an', 'fingen an'],
    'Futur I': ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'].map((f) => f + ' anfangen'),
  }
  for (const round of [1, 2]) {
    await press(button(page, 'Verb forms · 1'))
    const tense = (
      await page.getByText(/^(Präsens|Perfekt|Präteritum|Futur I) · anfangen/).innerText()
    ).split(' · ')[0]
    const person = (await page.getByRole('heading', { level: 2 }).innerText()).split(' ')[0]
    const response =
      forms[tense][['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'].indexOf(person)]
    if (round === 1) await press(button(page, response))
    else {
      await typeText(page.getByLabel('Your answer'), response)
      await press(button(page, 'Check answer'))
    }
    await expect(page.getByText('Correct!')).toBeVisible()
    await press(button(page, 'Continue'))
    await expect(page.getByText('100%', { exact: true })).toBeVisible()
    await press(button(page, 'Back to daily review'))
  }
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
})
