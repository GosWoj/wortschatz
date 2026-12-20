import { test, expect } from '@playwright/test'
import { button, tapHere, openLibrary } from './helpers'

test('Back to top cancels a batch while the loading throttle is pending', async ({ page }) => {
  const start = new Date(2026, 1, 1, 12)
  await page.clock.install({ time: start })
  await openLibrary({ page })
  await page.clock.pauseAt(new Date(start.getTime() + 60000))
  const rows = page.locator('article[data-item]')
  // Observe the real sentinel. Wait for the browser to deliver the visibility
  // change before advancing the throttle clock, even on slower WebKit builds.
  async function edge(visible: boolean) {
    await button(page, 'Load 25 more').evaluate(
      (node, visible) =>
        new Promise<void>((resolve) => {
          const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting !== visible) return
            observer.disconnect()
            resolve()
          })
          observer.observe(node)
          if (visible) window.scrollTo(0, document.documentElement.scrollHeight)
        }),
      visible,
    )
  }
  await edge(true)
  await page.clock.runFor(20)
  await expect(rows).toHaveCount(50)
  await edge(true)
  await page.clock.runFor(100)
  await expect(rows).toHaveCount(50)
  await tapHere(button(page, 'Back to top'))
  await edge(false)
  await page.clock.runFor(500)
  await expect(rows).toHaveCount(50)
  await expect(page.getByRole('heading', { name: 'Words', exact: true })).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})
