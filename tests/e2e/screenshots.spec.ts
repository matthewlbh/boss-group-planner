import { test } from '@playwright/test'
import { screens, show } from './screens'

const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
]

// Run with `npm run screenshots`. It rewrites docs/screenshots, so it is off by default.
test.describe('screenshots', () => {
  test.beforeEach(() => {
    test.skip(!process.env.SCREENSHOTS || test.info().project.name !== 'desktop', 'Only runs on request')
  })
  for (const size of sizes) {
    for (const screen of screens) {
      test(`${screen.name} ${size.name}`, async ({ page }) => {
        await page.setViewportSize(size)
        await show(page, screen)
        await page.screenshot({ path: `docs/screenshots/${screen.name}-${size.name}.png` })
      })
    }
  }
})
