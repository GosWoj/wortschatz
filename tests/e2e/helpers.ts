import { test, expect, type Locator, type Page } from '@playwright/test'

export async function press(target: Locator) {
  if (test.info().project.use.hasTouch) await target.tap()
  else await target.click()
}
export const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
export async function navigate(page: Page, name: string) {
  await press(page.getByRole('navigation').getByRole('link', { name }))
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    name === 'Review' ? 'Daily review' : name,
  )
}
export async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
}
// Check the actual hit target before tapping. Locator actions can scroll automatically.
export async function reachable(target: Locator) {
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
export async function tapHere(target: Locator) {
  await reachable(target)
  const r = (await target.boundingBox())!
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2
  if (test.info().project.use.hasTouch) await target.page().touchscreen.tap(x, y)
  else await target.page().mouse.click(x, y)
}

export async function typeText(target: Locator, text: string) {
  await press(target)
  await expect(target).toBeFocused()
  await target.pressSequentially(text)
  await expect(target).toHaveValue(text)
}

export async function choose(select: Locator, label: string) {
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

export async function scrollDown(page: Page) {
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
export async function scrollToControl(target: Locator) {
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

export async function startExercise(page: Page, mode: string) {
  await press(button(page, 'Exercises'))
  await choose(page.getByLabel('Exercise', { exact: true }), mode)
  await scrollToControl(button(page, 'Start exercise'))
  await tapHere(button(page, 'Start exercise'))
}

export async function openLibrary({ page }: { page: Page }) {
  await page.goto('./')
  await expect(page.locator('article[data-item]')).toHaveCount(25)
  // Font swaps can move the loading sentinel below the viewport after a scroll.
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}
export async function stubSpeech(page: Page) {
  // Stub the device boundary only. The real button must create a German utterance.
  await page.evaluate(() => {
    const engine = {
      cancel() {},
      getVoices: () => [{ lang: 'en-US' }, { lang: 'de-DE' }],
      speak(u: SpeechSynthesisUtterance) {
        document.body.dataset.played = u.lang + ' ' + u.text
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
}
