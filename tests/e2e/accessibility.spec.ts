import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('Practice and Review have accessible controls', async ({ page }) => {
  for (const path of ['practice', 'daily-review']) {
    await page.goto('./#' + path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  }
})

test('Lagoon ignores an old palette and keeps word-class text readable in both modes', async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem('wort-palette', 'Terracotta'))
  await page.goto('./')
  const label = page.getByRole('button', { name: 'Filter by word class: Verb' }).first()
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: 'Dark mode' }).click()
    await expect(page.locator('.app')).toHaveCSS(
      'background-color',
      mode === 'dark' ? 'rgb(16, 35, 39)' : 'rgb(239, 247, 247)',
    )
    await expect(label).toHaveCSS('color', 'rgb(22, 100, 65)')
    if (!info.project.use.hasTouch) {
      await label.hover()
      await expect(label).toHaveCSS('text-decoration-line', 'underline')
      await expect(label).toHaveCSS('color', 'rgb(22, 100, 65)')
      await page.mouse.move(0, 0)
    }
  }
})
