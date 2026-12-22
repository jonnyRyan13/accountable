import { expect, test, type Page } from '@playwright/test'
import { choose, createViaApi, dialog, fetchList, isoDay, row, search, watchConsole } from './helpers'

// The colors of each mode, as the browser reports them. They are the tokens in
// frontend/src/styles/tokens.css and the table in docs/spec.md section 4.
const LIGHT = {
  page: 'rgb(240, 244, 245)',
  panel: 'rgb(255, 255, 255)',
  sidebar: 'rgb(7, 59, 76)',
  axis: 'rgb(82, 114, 125)',
  grid: 'rgb(221, 229, 231)',
  dot: 'rgb(255, 255, 255)',
}
const DARK = {
  page: 'rgb(6, 31, 23)',
  panel: 'rgb(12, 46, 34)',
  sidebar: 'rgb(3, 20, 14)',
  raised: 'rgb(20, 61, 46)',
  message: 'rgb(29, 84, 65)',
  ink: 'rgb(205, 216, 219)',
  axis: 'rgb(143, 181, 165)',
  grid: 'rgb(36, 80, 63)',
  dot: 'rgb(12, 46, 34)',
}

const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu', exact: true })
const body = (page: Page) => page.locator('body')
const panel = (page: Page) => page.locator('.panel').first()
const sidebar = (page: Page) => page.locator('.sidebar')

/** Choose a theme in the menu under the initials, as a person would (THEME-1). */
async function chooseTheme(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await menuButton(page).click()
  await page.getByRole('menuitemradio', { name: theme, exact: true }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}
const toDark = (page: Page) => chooseTheme(page, 'Dark')
const toLight = (page: Page) => chooseTheme(page, 'Light')

async function expectLight(page: Page) {
  await expect(menuButton(page)).toBeVisible()
  await expect(body(page)).toHaveCSS('background-color', LIGHT.page)
}

async function expectDark(page: Page) {
  await expect(menuButton(page)).toBeVisible()
  await expect(body(page)).toHaveCSS('background-color', DARK.page)
}

/** Open a screen and switch it to dark mode. */
async function openDark(page: Page, path: string) {
  await page.goto(path)
  await toDark(page)
  await expectDark(page)
}

test('on a light device the app starts in light mode', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expectLight(page)
  await expect(panel(page)).toHaveCSS('background-color', LIGHT.panel)
  expect(errors).toEqual([])
})

test('the menu switches the whole app to dark mode and back, without a reload', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expect(panel(page)).toBeVisible()
  // A reload would lose this mark.
  await page.evaluate(() => ((window as any).stillHere = true))

  await toDark(page)
  await expectDark(page)
  await expect(panel(page)).toHaveCSS('background-color', DARK.panel)
  await expect(sidebar(page)).toHaveCSS('background-color', DARK.sidebar)
  await expect(body(page)).toHaveCSS('color', DARK.ink)

  await toLight(page)
  await expectLight(page)
  await expect(panel(page)).toHaveCSS('background-color', LIGHT.panel)
  await expect(sidebar(page)).toHaveCSS('background-color', LIGHT.sidebar)

  expect(await page.evaluate(() => (window as any).stillHere)).toBe(true)
  expect(errors).toEqual([])
})

test('the choice is remembered after a reload', async ({ page }) => {
  const errors = watchConsole(page)
  await openDark(page, '/')
  await page.reload()
  await expectDark(page)
  await expect(panel(page)).toHaveCSS('background-color', DARK.panel)

  await toLight(page)
  await page.reload()
  await expectLight(page)
  expect(errors).toEqual([])
})

test('a remembered dark mode is there before the app itself has loaded', async ({ page }) => {
  const errors = watchConsole(page)
  await openDark(page, '/')

  // Hold the app's own script back, and load the page again.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/src/main.tsx*', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  // Nothing of the app is on the page yet.
  await expect(page.locator('#root')).toBeEmpty()

  release()
  await expectDark(page)
  expect(errors).toEqual([])
})

test('the menu is on every screen, and the mode holds from one to the next', async ({ page }) => {
  const errors = watchConsole(page)
  await openDark(page, '/')

  for (const section of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section }).click()
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible()
    await expectDark(page)
  }

  // A record page.
  const organization = (await fetchList(page, 'organizations'))[0]
  await page.goto(`/organizations/${organization.id}`)
  await expect(page.getByRole('heading', { level: 1, name: organization.name })).toBeVisible()
  await expectDark(page)
  await expect(panel(page)).toHaveCSS('background-color', DARK.panel)
  expect(errors).toEqual([])
})

test('switching mode changes nothing else on the screen', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/contacts')
  await search(page, 'an')
  await page
    .getByRole('group', { name: 'Status' })
    .getByRole('button', { name: /^Customer/ })
    .click()
  await expect(page).toHaveURL(/filter=Customer/)
  const address = page.url()
  const rows = await page.locator('table.table tbody tr').allTextContents()
  expect(rows.length).toBeGreaterThan(0)

  await toDark(page)
  await expectDark(page)
  expect(page.url()).toBe(address)
  await expect(page.getByRole('searchbox')).toHaveValue('an')
  expect(await page.locator('table.table tbody tr').allTextContents()).toEqual(rows)

  // Saving a form leaves the mode alone too.
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  await dialog(page).getByLabel('Name').fill('Mode test deal')
  await choose(page, 'Organization', 'Lumen Studio')
  await dialog(page).getByLabel('Value').fill('4000')
  await dialog(page).getByLabel('Expected close date').fill(isoDay(45))
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await search(page, 'mode test')
  await expect(row(page, 'Mode test deal')).toBeVisible()
  await expectDark(page)
  expect(errors).toEqual([])
})

test('in dark mode a form and a delete dialog are on the raised color', async ({ page }) => {
  const errors = watchConsole(page)
  await openDark(page, '/deals')

  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page)).toHaveCSS('background-color', DARK.raised)
  await expect(dialog(page)).toHaveCSS('color', DARK.ink)
  await expect(dialog(page).getByLabel('Name')).toHaveCSS('background-color', DARK.raised)
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toHaveCount(0)

  await page
    .locator('table.table tbody tr')
    .first()
    .getByRole('button', { name: /^Delete/ })
    .click()
  await expect(page.getByRole('alertdialog')).toHaveCSS('background-color', DARK.raised)
  await expect(page.getByRole('alertdialog')).toHaveCSS('color', DARK.ink)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('in dark mode a message is on the message color, and Undo still works', async ({ page }) => {
  const errors = watchConsole(page)
  const organization = (await fetchList(page, 'organizations'))[0]
  const deal = await createViaApi(page, 'deals', {
    name: 'Mode message deal',
    organization_id: organization.id,
    value: 5000,
    expected_close_date: isoDay(30),
  })
  await openDark(page, '/pipeline')
  const card = page.locator(`[data-deal-id="${deal.id}"]`)
  const column = (stage: string) => page.locator(`[data-stage="${stage}"]`)
  await expect(column('New').locator(card)).toBeVisible()

  // Across to the next column with the keyboard, at a person's pace.
  await card.focus()
  for (const name of ['Space', 'ArrowRight', 'Space']) {
    await page.keyboard.press(name)
    await page.waitForTimeout(150)
  }
  const toast = page.locator('.toast', { hasText: 'Mode message deal moved to Qualified' })
  await expect(toast).toBeVisible()
  await expect(toast).toHaveCSS('background-color', DARK.message)
  await expect(toast).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(column('Qualified').locator(card)).toBeVisible()

  await toast.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(column('New').locator(card)).toBeVisible()
  await expectDark(page)
  expect(errors).toEqual([])
})

test('the charts follow the mode', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  const revenue = page.getByTestId('revenue-chart')
  const wonLost = page.getByTestId('won-lost-chart')
  const parts = [
    {
      name: 'axis' as const,
      css: 'fill',
      of: (chart: typeof revenue) => chart.locator('.recharts-cartesian-axis-tick-value'),
    },
    {
      name: 'grid' as const,
      css: 'stroke',
      of: (chart: typeof revenue) => chart.locator('.recharts-cartesian-grid line'),
    },
  ]

  for (const [mode, colors] of [
    ['light', LIGHT],
    ['dark', DARK],
  ] as const) {
    if (mode === 'dark') await toDark(page)
    for (const chart of [revenue, wonLost]) {
      for (const part of parts) {
        await expect(part.of(chart).first(), `${mode} ${part.name}`).toHaveCSS(part.css, colors[part.name])
      }
    }
    await expect(revenue.locator('.recharts-area-dot').first(), `${mode} dot`).toHaveCSS('fill', colors.dot)
  }

  // A tooltip, still in dark mode.
  const dot = (await revenue.locator('.recharts-area-dot').last().boundingBox())!
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2 + 30)
  await expect(revenue.locator('.chart-tip')).toHaveCSS('background-color', DARK.message)
  await expect(revenue.locator('.chart-tip')).toHaveCSS('color', 'rgb(255, 255, 255)')
  expect(errors).toEqual([])
})
