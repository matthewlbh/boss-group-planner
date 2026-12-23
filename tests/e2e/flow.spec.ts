import { expect, type Page, test } from '@playwright/test'
import { bigGroup, codeFor, cs102 } from './data'

const stepLink = (page: Page, name: string) => page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name })

async function pasteAndSave(page: Page, text = cs102) {
  await page.getByLabel('Paste from BOSS Course Search').fill(text)
  await page.getByRole('button', { name: 'Check what I pasted' }).click()
  await page.getByRole('button', { name: /^Save \d course/ }).click()
}
async function addPerson(page: Page, name: string, courses: string[] = ['CS102']) {
  await page.locator('#new-name').fill(name)
  await page.getByRole('button', { name: 'Add person' }).click()
  await expect(page.getByRole('heading', { name: `Which courses does ${name} want?` })).toBeVisible()
  for (const c of courses) await page.getByRole('checkbox', { name: c }).check()
}

/** Drags across the busy grid with a mouse, or with a real touch gesture on the phone project. */
async function drag(page: Page, from: string, to: string) {
  const cell = (label: string) => page.getByRole('gridcell', { name: label })
  await cell(from).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const centre = async (label: string) => {
    const b = (await cell(label).boundingBox())!
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const [a, b] = [await centre(from), await centre(to)]
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  if (test.info().project.name === 'phone') {
    const cdp = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    await send('touchStart', [a])
    await send('touchMove', [middle])
    await send('touchMove', [b])
    await send('touchEnd', [])
  } else {
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(middle.x, middle.y)
    await page.mouse.move(b.x, b.y)
    await page.mouse.up()
  }
}
const busyCells = (page: Page) => page.locator('[role=gridcell][aria-selected=true]')
const importCode = async (page: Page, code: string) => {
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await page.getByLabel('Paste a code').fill(code)
  await page.getByRole('button', { name: 'Check code' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('the whole journey: paste, people, busy times, results, fallbacks', async ({ page }) => {
  await page.getByLabel('Paste from BOSS Course Search').fill(cs102)
  await page.getByRole('button', { name: 'Check what I pasted' }).click()
  await expect(page.getByRole('heading', { name: 'Does this look right?' })).toBeVisible()
  await expect(page.getByRole('row')).toHaveCount(5)
  await expect(page.getByRole('row', { name: /G2/ })).toContainText('Mon 15:30 to 18:45')
  await page.getByRole('button', { name: 'Save 1 course' }).click()
  await page.getByRole('link', { name: 'Next: people' }).click()

  await addPerson(page, 'Alex')
  await drag(page, 'Tuesday 12:00 to 12:30, free', 'Tuesday 13:30 to 14:00, free')
  await expect(busyCells(page)).toHaveCount(4)
  await addPerson(page, 'Sam')
  await expect(page.getByText('Alex and Sam together')).toBeVisible()

  await page.getByRole('link', { name: 'See results' }).click()
  await expect(page.getByRole('heading', { name: '3 options work for everyone' })).toBeVisible()
  await expect(page.getByText("G3 clashes with Alex's Tuesday CCA (12:00 to 14:00).")).toBeVisible()

  await page.getByRole('link', { name: /^Option 1/ }).click()
  await expect(page.getByRole('heading', { name: 'What to bid for' })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Alex's week/ })).toBeVisible()
  await page.getByRole('button', { name: 'Sam', exact: true }).click()
  await expect(page.getByRole('img', { name: /^Sam's week/ })).toBeVisible()
  await expect(page.getByText('26 Apr 2027, 13:00 to 15:00').first()).toBeVisible()
  const lost = page.locator('section', { has: page.getByRole('heading', { name: 'If a bid is lost' }) })
  await expect(lost.getByText(/^G\d$/)).toHaveCount(3) // the pick itself and two others
})

test('dragging over busy time clears it, and one day can be copied to others', async ({ page }) => {
  await pasteAndSave(page)
  await stepLink(page, 'People').click()
  await addPerson(page, 'Alex')
  await drag(page, 'Monday 09:00 to 09:30, free', 'Monday 10:30 to 11:00, free')
  await expect(busyCells(page)).toHaveCount(4)
  await drag(page, 'Monday 09:30 to 10:00, busy: CCA', 'Monday 10:00 to 10:30, busy: CCA')
  await expect(busyCells(page)).toHaveCount(2)

  await page.getByText('Copy one day to others').click()
  await page.getByRole('checkbox', { name: 'Wed' }).check()
  await page.getByRole('checkbox', { name: 'Fri' }).check()
  await page.getByRole('button', { name: 'Copy Monday' }).click()
  await expect(busyCells(page)).toHaveCount(6)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(busyCells(page)).toHaveCount(2)
})

test('busy times work with the keyboard and with exact times', async ({ page }) => {
  await stepLink(page, 'People').click()
  await addPerson(page, 'Alex', [])
  await page.getByRole('gridcell', { name: 'Monday 09:00 to 09:30, free' }).focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(busyCells(page)).toHaveCount(3)

  await page.getByText(/List of busy times/).click()
  await page.getByRole('combobox', { name: 'Day' }).selectOption('Sunday')
  await page.getByLabel('From', { exact: true }).fill('20:15')
  await page.getByLabel('To', { exact: true }).fill('19:15')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('later end time')
  await page.getByLabel('To', { exact: true }).fill('21:45')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('Sunday 20:15 to 21:45')).toBeVisible()
})

test('unread lines are shown and a missing heading is asked for', async ({ page }) => {
  await page.getByRole('button', { name: 'Check what I pasted' }).click()
  await expect(page.getByRole('alert')).toContainText('Paste something first')
  await page.getByLabel('Paste from BOSS Course Search').fill(`${cs102.split('\n').slice(2).join('\n')}\nSession expired`)
  await page.getByRole('button', { name: 'Check what I pasted' }).click()
  await expect(page.getByRole('heading', { name: '1 line could not be read' })).toBeVisible()
  await expect(page.getByText('Session expired')).toBeVisible()
  await page.getByRole('button', { name: 'Save 1 course' }).click()
  await expect(page.getByText('Type a course code with letters then numbers')).toBeVisible()
  await page.getByLabel('Course code').fill('cs102')
  await page.getByRole('button', { name: 'Save 1 course' }).click()
  await expect(page.getByRole('heading', { name: 'Your courses' })).toBeVisible()
  await expect(page.locator('summary')).toContainText('CS102')
})

test('a section can be typed in by hand', async ({ page }) => {
  await page.getByRole('button', { name: 'Type it in instead' }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Course code').fill('is216')
  await form.getByRole('button', { name: 'Save section' }).click()
  await expect(form.getByRole('alert')).toContainText('section such as G1')
  await form.getByLabel('Section', { exact: true }).fill('g1')
  await form.getByLabel('First day of classes').fill('2027-01-11')
  await form.getByLabel('Last day of classes').fill('2027-04-18')
  await form.getByLabel('Starts').first().fill('12:00')
  await form.getByLabel('Ends').first().fill('15:15')
  await form.getByRole('button', { name: 'Save section' }).click()
  await expect(form).toBeHidden()
  await page.locator('summary').click()
  await expect(page.getByRole('row', { name: /G1/ })).toContainText('Mon 12:00 to 15:15')
})

test('when nothing fits, the app says why and can apply a fix', async ({ page }) => {
  await pasteAndSave(page)
  await stepLink(page, 'People').click()
  await addPerson(page, 'Alex')
  await drag(page, 'Monday 12:00 to 12:30, free', 'Monday 16:00 to 16:30, free')
  await addPerson(page, 'Sam')
  await drag(page, 'Tuesday 12:00 to 12:30, free', 'Tuesday 16:00 to 16:30, free')
  await page.getByRole('link', { name: 'See results' }).click()
  await expect(page.getByRole('heading', { name: 'Nothing fits everyone yet' })).toBeVisible()
  await expect(page.getByText("Every CS102 section clashes with Alex's and Sam's busy times.")).toBeVisible()
  await page.getByRole('button', { name: /Try this: Letting Alex and Sam take different CS102 sections/ }).click()
  await expect(page.getByRole('heading', { name: '4 options work for everyone' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Nothing fits everyone yet' })).toBeVisible()
})

test('a group can be split and put back together', async ({ page }) => {
  await pasteAndSave(page)
  await stepLink(page, 'People').click()
  for (const n of ['Alex', 'Sam', 'Jo']) await addPerson(page, n)
  await page.getByRole('button', { name: 'Split up CS102' }).click()
  await page.getByLabel('CS102 group for Sam').selectOption('Group 1')
  await expect(page.getByText('Split into 2 groups')).toBeVisible()
  await stepLink(page, 'Results').click()
  await expect(page.getByRole('heading', { name: '16 options work for everyone' })).toBeVisible()
  await stepLink(page, 'People').click()
  await page.getByRole('button', { name: 'Put everyone together for CS102' }).click()
  await expect(page.getByText('Alex, Sam and Jo together')).toBeVisible()
})

test('two friends combine their plans without duplicates', async ({ page, browser }) => {
  await pasteAndSave(page)
  await stepLink(page, 'People').click()
  await addPerson(page, 'Alex')
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const code = await page.getByLabel('Your plan as a code').inputValue()
  await page.getByRole('button', { name: 'Close' }).click()

  // Sam opens the plan in a different browser, adds themselves and sends it back.
  const { viewport, baseURL } = test.info().project.use
  const other = await browser.newContext({ viewport, baseURL, hasTouch: true })
  const sam = await other.newPage()
  await sam.goto('./')
  await importCode(sam, `here: ${code}`)
  await expect(sam.getByText('Adds CS102 and Alex')).toBeVisible()
  await sam.getByRole('button', { name: 'Add to my plan' }).click()
  await stepLink(sam, 'People').click()
  await addPerson(sam, 'Sam')
  await sam.getByRole('button', { name: 'Share', exact: true }).click()
  const [file] = await Promise.all([sam.waitForEvent('download'), sam.getByRole('button', { name: 'Download as a file' }).click()])
  const path = test.info().outputPath('plan.json')
  await file.saveAs(path)
  await other.close()

  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(page.getByText('Adds Sam')).toBeVisible()
  await expect(page.getByText('Already up to date: CS102 and Alex')).toBeVisible()
  await page.getByRole('button', { name: 'Add to my plan' }).click()
  await expect(page.getByRole('list', { name: 'People' }).getByRole('button')).toHaveCount(2)
  await stepLink(page, 'Results').click()
  await expect(page.getByRole('heading', { name: '4 options work for everyone' })).toBeVisible()
})

test('a bad code is explained', async ({ page }) => {
  await importCode(page, 'hello')
  await expect(page.getByRole('alert')).toContainText('Codes start with BOSS1-')
  await page.getByLabel('Paste a code').fill(codeFor(bigGroup()).slice(0, 200))
  await page.getByRole('button', { name: 'Check code' }).click()
  await expect(page.getByRole('alert')).toContainText('damaged or cut off')
})

test('the example shows results at once, survives a refresh and can be exported', async ({ page, context }) => {
  await page.getByRole('button', { name: 'Load example' }).click()
  await expect(page.getByRole('heading', { name: /options work for everyone/ })).toBeVisible()
  const heading = await page.getByRole('heading', { level: 1 }).innerText()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)

  await page.getByRole('link', { name: /^Option 2/ }).click()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.getByRole('button', { name: 'Copy for group chat' }).click()
  await expect(page.getByText('Copied. Paste it into your group chat.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('BOSS plan, option 2')

  const [image] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as picture' }).click()])
  expect(image.suggestedFilename()).toBe('boss-option-2.png')
  await image.saveAs(test.info().outputPath('option.png'))
})

test('changing what matters changes the order', async ({ page }) => {
  await importCode(page, codeFor(bigGroup()))
  await page.getByRole('button', { name: 'Add to my plan' }).click()
  await stepLink(page, 'Results').click()
  await expect(page.getByRole('heading', { name: '168 options work for everyone' })).toBeVisible()
  const first = page.getByRole('link', { name: /^Option 1/ })
  const before = await first.innerText()
  for (const label of ['Fewer school days', 'Shorter gaps', 'Avoid before 10:00', 'Avoid after 18:00']) await page.getByLabel(label).uncheck()
  await expect(first).not.toHaveText(before)
})

test('undo is withdrawn once something else has changed', async ({ page }) => {
  await pasteAndSave(page)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await stepLink(page, 'People').click()
  await addPerson(page, 'Alex')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
})

test('nothing is sent to another server', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost:4173|data:|blob:)/.test(r.url())) outside.push(r.url())
  })
  await page.reload()
  await page.getByRole('button', { name: 'Load example' }).click()
  await expect(page.getByRole('heading', { name: /options work for everyone/ })).toBeVisible()
  expect(outside).toEqual([])
})
