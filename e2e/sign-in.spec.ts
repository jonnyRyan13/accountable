import { expect, test, type Page } from '@playwright/test'
import { signedOut, signInAs, tokenOf, watchConsole } from './helpers'

// The sign-in screen's colors in each mode, as the browser reports them: the tokens in
// frontend/src/styles/tokens.css. Its dark half is the sidebar's color.
const LIGHT = { page: 'rgb(240, 244, 245)', name: 'rgb(7, 59, 76)', ink: 'rgb(7, 59, 76)' }
const DARK = { page: 'rgb(6, 31, 23)', name: 'rgb(3, 20, 14)', ink: 'rgb(205, 216, 219)' }

const signInHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Sign in' })
const sidebar = (page: Page) => page.locator('.sidebar')

test.describe('signed out', () => {
  test.use(signedOut)

  test('every address shows the sign-in screen and no sidebar', async ({ page }) => {
    const errors = watchConsole(page)
    // A record that exists, so only the missing sign-in keeps it off the screen.
    const listed = await page.request.get('/api/organizations', { headers: tokenOf('Dana') })
    expect(listed.ok()).toBeTruthy()
    const [org] = await listed.json()

    for (const path of ['/', '/deals', `/organizations/${org.id}`]) {
      await page.goto(path)
      await expect(signInHeading(page)).toBeVisible()
      await expect(page.getByRole('button', { name: 'Sign in as Dana Okafor' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Sign in as Sam Rivera' })).toBeVisible()
      await expect(sidebar(page)).toHaveCount(0)
      await expect(page.getByRole('navigation')).toHaveCount(0)
      await expect(page.getByText(org.name)).toHaveCount(0)
      // The address is left alone, so signing in lands on the page asked for.
      await expect(page).toHaveURL(new RegExp(`${path}$`))
    }
    expect(errors).toEqual([])
  })

  test('signing in as Dana from /pipeline lands on /pipeline', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/pipeline')
    await expect(signInHeading(page)).toBeVisible()
    await signInAs(page, 'Dana')
    await expect(page).toHaveURL(/\/pipeline$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeVisible()
    await expect(page.locator('[data-stage="New"]')).toBeVisible()
    await expect(sidebar(page)).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a refresh keeps Dana signed in', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/deals')
    await signInAs(page, 'Dana')
    await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
    await expect(page.locator('table.table tbody tr').first()).toBeVisible()
    await expect(signInHeading(page)).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('a request to /api/deals is refused', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/deals')
    await expect(signInHeading(page)).toBeVisible()

    const noToken = await page.request.get('/api/deals')
    expect(noToken.status()).toBe(401)
    const madeUp = await page.request.get('/api/deals', { headers: { Authorization: 'Bearer stand-in:nobody' } })
    expect(madeUp.status()).toBe(401)
    expect(errors).toEqual([])
  })

  test('the sign-in screen follows the theme, in both modes', async ({ page }) => {
    const errors = watchConsole(page)
    const nameHalf = page.locator('.signin-name')

    await page.goto('/')
    await expect(signInHeading(page)).toBeVisible()
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT.page)
    await expect(nameHalf).toHaveCSS('background-color', LIGHT.name)
    await expect(signInHeading(page)).toHaveCSS('color', LIGHT.ink)

    // The choice is kept under this key (THEME-2); the screen has no control for it.
    await page.evaluate(() => localStorage.setItem('accountable-mode', 'dark'))
    await page.reload()
    await expect(signInHeading(page)).toBeVisible()
    await expect(page.locator('body')).toHaveCSS('background-color', DARK.page)
    await expect(nameHalf).toHaveCSS('background-color', DARK.name)
    await expect(signInHeading(page)).toHaveCSS('color', DARK.ink)
    expect(errors).toEqual([])
  })
})
