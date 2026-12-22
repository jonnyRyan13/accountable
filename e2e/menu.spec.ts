import { expect, test, type Page } from '@playwright/test'
import { signedOut, signInAs, watchConsole } from './helpers'

// The colors of each mode, as the browser reports them: the tokens in frontend/src/styles/tokens.css.
const LIGHT = { page: 'rgb(240, 244, 245)', raised: 'rgb(255, 255, 255)' }
const DARK = { page: 'rgb(6, 31, 23)', raised: 'rgb(20, 61, 46)' }
// Sea Green with Midnight letters, in both modes (MENU-1).
const BUTTON = { fill: 'rgb(6, 214, 160)', letters: 'rgb(7, 59, 76)' }

type Theme = 'Light' | 'Dark' | 'System'

const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu', exact: true })
const menu = (page: Page) => page.getByRole('menu')
const themeRow = (page: Page, theme: Theme) => menu(page).getByRole('menuitemradio', { name: theme, exact: true })
const signOutRow = (page: Page) => menu(page).getByRole('menuitem', { name: 'Sign out', exact: true })
const signInHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Sign in' })
const body = (page: Page) => page.locator('body')

async function chooseTheme(page: Page, theme: Theme) {
  await menuButton(page).click()
  await themeRow(page, theme).click()
  await expect(menu(page)).toHaveCount(0)
}

/** Open the menu, check the tick is on this theme and on no other, and close it again. */
async function expectTick(page: Page, theme: Theme) {
  await menuButton(page).click()
  await expect(themeRow(page, theme)).toHaveAttribute('aria-checked', 'true')
  await expect(themeRow(page, theme)).toContainText('✓')
  await expect(menu(page).getByRole('menuitemradio', { checked: true })).toHaveCount(1)
  await expect(menu(page).getByText('✓')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
}

const expectLight = (page: Page) => expect(body(page)).toHaveCSS('background-color', LIGHT.page)
const expectDark = (page: Page) => expect(body(page)).toHaveCSS('background-color', DARK.page)

test.describe('signed in by hand', () => {
  // Without this, every request would carry Dana's token whoever the app had signed in.
  test.use(signedOut)

  test('the button shows the initials, and the menu shows the name', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/')
    await signInAs(page, 'Dana')
    await expect(menuButton(page)).toHaveText('DO')
    await expect(menuButton(page)).toHaveCSS('background-color', BUTTON.fill)
    await expect(menuButton(page)).toHaveCSS('color', BUTTON.letters)
    await expect(menuButton(page)).toHaveCSS('border-radius', '50%')

    await menuButton(page).click()
    await expect(menu(page)).toContainText('Signed in as')
    await expect(menu(page)).toContainText('Dana Okafor')
    await expect(menu(page).getByText('Theme', { exact: true })).toBeVisible()
    await expect(menu(page).getByRole('menuitemradio')).toHaveText(['Light', 'Dark', '✓System'])
    await signOutRow(page).click()

    // The next person sees their own initials and name, not Dana's.
    await signInAs(page, 'Sam')
    await expect(menuButton(page)).toHaveText('SR')
    await menuButton(page).click()
    await expect(menu(page)).toContainText('Sam Rivera')
    await expect(menu(page)).not.toContainText('Dana Okafor')
    expect(errors).toEqual([])
  })

  test('"Sign out" shows the sign-in screen, and Back does not bring the app back', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/')
    await signInAs(page, 'Dana')
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Deals' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
    await expect(page.locator('table.table tbody tr').first()).toBeVisible()

    await menuButton(page).click()
    await signOutRow(page).click()
    await expect(signInHeading(page)).toBeVisible()
    await expect(page.locator('.sidebar')).toHaveCount(0)
    await expect(page.locator('table.table')).toHaveCount(0)

    await page.goBack()
    await expect(signInHeading(page)).toBeVisible()
    await expect(page.locator('.sidebar')).toHaveCount(0)
    await expect(page.locator('.panel')).toHaveCount(0)

    // A refresh doesn't sign Dana back in either.
    await page.reload()
    await expect(signInHeading(page)).toBeVisible()
    expect(errors).toEqual([])
  })
})

test('a fresh browser has the tick on System, and follows a dark device and a light one', async ({ page }) => {
  const errors = watchConsole(page)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expectDark(page)
  await expectTick(page, 'System')
  // Nothing is stored until a choice is made.
  expect(await page.evaluate(() => localStorage.getItem('accountable-mode'))).toBeNull()

  await page.emulateMedia({ colorScheme: 'light' })
  await page.reload()
  await expectLight(page)
  await expectTick(page, 'System')
  expect(errors).toEqual([])
})

test('on a dark device with nothing stored, the page is dark before the app itself has loaded', async ({ page }) => {
  const errors = watchConsole(page)
  await page.emulateMedia({ colorScheme: 'dark' })

  // Hold the app's own script back.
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
  expect(await page.evaluate(() => localStorage.getItem('accountable-mode'))).toBeNull()

  release()
  await expect(menuButton(page)).toBeVisible()
  await expectDark(page)
  expect(errors).toEqual([])
})

test('choosing Dark, then reloading, keeps Dark, and the same for Light', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expectLight(page)

  await chooseTheme(page, 'Dark')
  await expectDark(page)
  await page.reload()
  await expectDark(page)
  await expectTick(page, 'Dark')
  // The menu follows the theme too (THEME-3).
  await menuButton(page).click()
  await expect(menu(page)).toHaveCSS('background-color', DARK.raised)
  await page.keyboard.press('Escape')

  // On a dark device, so Light is a choice and not what System would give.
  await page.emulateMedia({ colorScheme: 'dark' })
  await chooseTheme(page, 'Light')
  await expectLight(page)
  await page.reload()
  await expectLight(page)
  await expectTick(page, 'Light')
  await menuButton(page).click()
  await expect(menu(page)).toHaveCSS('background-color', LIGHT.raised)
  expect(errors).toEqual([])
})

test('with System chosen, the page follows the device without a reload', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await chooseTheme(page, 'Dark')
  await expectDark(page)
  await chooseTheme(page, 'System')
  await expectLight(page)
  // A reload would lose this mark.
  await page.evaluate(() => ((window as any).stillHere = true))

  await page.emulateMedia({ colorScheme: 'dark' })
  await expectDark(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await expectLight(page)

  // A choice of Dark is left alone when the device changes.
  await chooseTheme(page, 'Dark')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.emulateMedia({ colorScheme: 'light' })
  await expectDark(page)

  expect(await page.evaluate(() => (window as any).stillHere)).toBe(true)
  expect(errors).toEqual([])
})

test("a browser holding the old button's dark opens dark, with the tick on Dark", async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expectLight(page)
  // What the sidebar button stored before the menu took its place (THEME-2).
  await page.evaluate(() => localStorage.setItem('accountable-mode', 'dark'))
  await page.reload()
  await expectDark(page)
  await expectTick(page, 'Dark')
  expect(errors).toEqual([])
})

test('the menu opens, moves and closes with the keyboard', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await menuButton(page).focus()

  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeVisible()
  await expect(themeRow(page, 'Light')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(themeRow(page, 'Dark')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(themeRow(page, 'System')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(signOutRow(page)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  // The menu moves focus on a timer, so each key waits for the one before to land.
  await expect(themeRow(page, 'System')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(themeRow(page, 'Dark')).toBeFocused()

  // Enter chooses the row and closes the menu, and focus goes back to the button.
  await page.keyboard.press('Enter')
  await expect(menu(page)).toHaveCount(0)
  await expectDark(page)
  await expect(menuButton(page)).toBeFocused()

  // Space opens it too, and Escape closes it with nothing chosen.
  await page.keyboard.press('Space')
  await expect(menu(page)).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(menuButton(page)).toBeFocused()
  await expectDark(page)
  expect(errors).toEqual([])
})

test('a row reached with an arrow key shows a 2 px focus ring', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await menuButton(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  const dark = themeRow(page, 'Dark')
  await expect(dark).toBeFocused()
  await expect(dark).toHaveCSS('outline-style', 'solid')
  await expect(dark).toHaveCSS('outline-width', '2px')
  // Cerulean, the focus color in light mode (frontend/src/styles/tokens.css).
  await expect(dark).toHaveCSS('outline-color', 'rgb(17, 138, 178)')
  // The row the keys have left has no ring.
  await expect(themeRow(page, 'Light')).toHaveCSS('outline-style', 'none')

  // The mouse marks a row by its fill alone, and the keys bring the ring back.
  await themeRow(page, 'System').hover()
  await expect(themeRow(page, 'System')).toBeFocused()
  await expect(themeRow(page, 'System')).toHaveCSS('background-color', 'rgb(220, 238, 245)')
  await expect(themeRow(page, 'System')).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('ArrowUp')
  await expect(dark).toBeFocused()
  await expect(dark).toHaveCSS('outline-width', '2px')
  await page.keyboard.press('Escape')

  // Opened with the mouse, then moved through with the keys: the ring shows.
  await menuButton(page).click()
  await themeRow(page, 'Light').hover()
  await expect(themeRow(page, 'Light')).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('ArrowDown')
  await expect(dark).toBeFocused()
  await expect(dark).toHaveCSS('outline-style', 'solid')
  expect(errors).toEqual([])
})

test("when the person's details can't be loaded, the menu says so, and the theme and Sign out still work", async ({
  page,
}) => {
  await page.route('**/api/me', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"The database is away."}' }),
  )
  await page.goto('/')
  await expect(menuButton(page).locator('svg')).toBeVisible()
  await menuButton(page).click()
  await expect(menu(page)).toContainText("Couldn't load your details.")
  await themeRow(page, 'Dark').click()
  await expectDark(page)
  await menuButton(page).click()
  await signOutRow(page).click()
  await expect(signInHeading(page)).toBeVisible()
})
