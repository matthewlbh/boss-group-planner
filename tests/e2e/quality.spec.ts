import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { screens, show } from './screens'

for (const screen of screens) {
  test(`${screen.name} has no accessibility violations`, async ({ page }) => {
    await show(page, screen)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  })

  test(`${screen.name} never scrolls sideways`, async ({ page }) => {
    await show(page, screen)
    for (const width of test.info().project.name === 'phone' ? [390, 320] : [1440, 768]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `at ${width}px`).toBe(0)
    }
  })
}
