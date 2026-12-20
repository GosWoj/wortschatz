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
