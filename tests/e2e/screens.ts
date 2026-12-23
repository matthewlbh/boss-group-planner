import { expect, type Page } from '@playwright/test'
import type { Workspace } from '../../src/core/types'
import { bigGroup, cs102 } from './data'

const stuck = (): Workspace => {
  const ws = bigGroup()
  ws.people = ws.people.slice(0, 2)
  ws.people[1].commitments = [{ day: 0, start: 540, end: 1080, label: 'Work' }, { day: 1, start: 900, end: 1140, label: 'Work' }]
  return ws
}

/** Every main screen, used by both the accessibility checks and the screenshots. */
export const screens: { name: string; data?: () => Workspace; hash: string; act?: (page: Page) => Promise<void>; ready: string }[] = [
  { name: '1-courses-start', hash: '#/courses', ready: 'Find class sections' },
  {
    name: '2-courses-preview', hash: '#/courses', ready: 'Does this look right?',
    act: async (page) => {
      await page.locator('#paste').fill(`${cs102}\nYour session will expire soon`)
      await page.getByRole('button', { name: 'Check what I pasted' }).click()
    },
  },
  { name: '3-courses-saved', data: bigGroup, hash: '#/courses', ready: 'Your courses', act: (page) => page.locator('summary').first().click() },
  { name: '4-people', data: bigGroup, hash: '#/people', ready: 'Your group' },
  {
    name: '4-people-busy-times', data: bigGroup, hash: '#/people', ready: 'When is Wei Ling busy each week?',
    act: (page) => page.getByRole('heading', { name: /When is/ }).evaluate((el) => el.scrollIntoView()),
  },
  { name: '5-results', data: bigGroup, hash: '#/results', ready: 'options work for everyone' },
  { name: '6-option', data: bigGroup, hash: '#/results/2', ready: 'What to bid for' },
  { name: '7-nothing-fits', data: stuck, hash: '#/results', ready: 'What is in the way' },
  { name: '8-share', data: bigGroup, hash: '#/people', ready: 'Share plans', act: (page) => page.getByRole('button', { name: 'Share', exact: true }).click() },
  { name: '9-how-it-works', hash: '#/people', ready: 'Everything stays in your browser', act: (page) => page.getByRole('button', { name: 'How it works' }).click() },
  { name: '10-type-in', hash: '#/courses', ready: 'Type in a section', act: (page) => page.getByRole('button', { name: 'Type it in instead' }).click() },
]

export async function show(page: Page, screen: (typeof screens)[number]) {
  if (screen.data) {
    await page.addInitScript((data) => localStorage.setItem('boss-group-planner', data), JSON.stringify(screen.data()))
  }
  await page.goto(`./${screen.hash}`)
  await screen.act?.(page)
  await expect(page.getByRole('heading', { name: screen.ready })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(350) // let opening motion settle
}
