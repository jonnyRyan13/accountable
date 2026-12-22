import { expect, test, type Page } from '@playwright/test'
import { createViaApi, isoDay, watchConsole } from './helpers'

// The top bar's search box (SEARCH-1), which looks across all records. It is not the box above a
// table (TBL-1): that one is a `searchbox`, and `search()` in helpers.ts types in it.
const box = (page: Page) => page.getByRole('combobox', { name: 'Search organizations, contacts and deals' })
const list = (page: Page) => page.getByRole('listbox', { name: 'Search results' })
const group = (page: Page, kind: string) => list(page).getByRole('group', { name: kind })
const marked = (page: Page) => list(page).locator('[role="option"][aria-selected="true"]')

// The colors of each mode, as the browser reports them: the tokens in frontend/src/styles/tokens.css.
const LIGHT = { page: 'rgb(240, 244, 245)', raised: 'rgb(255, 255, 255)', marked: 'rgb(220, 238, 245)' }
const DARK = { page: 'rgb(6, 31, 23)', raised: 'rgb(20, 61, 46)', marked: 'rgb(14, 63, 82)' }

/** An organization, a contact and a deal that share a word nothing in the sample data has. */
async function addThree(page: Page, word: string) {
  const organization = await createViaApi(page, 'organizations', { name: `${word} Holdings`, industry: 'Logistics' })
  const contact = await createViaApi(page, 'contacts', {
    name: `Ada ${word}`,
    organization_id: organization.id,
    status: 'Lead',
  })
  const deal = await createViaApi(page, 'deals', {
    name: `${word} renewal`,
    organization_id: organization.id,
    stage: 'Proposal',
    value: 12000,
    expected_close_date: isoDay(30),
  })
  return { organization, contact, deal }
}

test('part of a name, typed in lower case, finds an organization, a contact and a deal', async ({ page }) => {
  const errors = watchConsole(page)
  await addThree(page, 'Quillfinder')
  await page.goto('/')
  await expect(box(page)).toHaveAttribute('placeholder', 'Search organizations, contacts and deals')

  await box(page).fill('uillfind')
  await expect(list(page).getByRole('group')).toHaveCount(3)
  const organization = group(page, 'Organizations').getByRole('option')
  await expect(organization).toHaveText(/Quillfinder Holdings/)
  await expect(organization).toHaveText(/Logistics/)
  await expect(organization.locator('b')).toHaveText('uillfind')
  await expect(group(page, 'Contacts').getByRole('option')).toHaveText(/Ada Quillfinder.*Quillfinder Holdings/)
  await expect(group(page, 'Deals').getByRole('option')).toHaveText(/Quillfinder renewal.*Proposal/)
  // The first result is the marked one.
  await expect(marked(page)).toHaveText(/Quillfinder Holdings/)
  expect(errors).toEqual([])
})

test('clicking a result opens its page and clears the box', async ({ page }) => {
  const errors = watchConsole(page)
  const { deal } = await addThree(page, 'Clickmere')
  await page.goto('/contacts')

  await box(page).fill('clickmere')
  await group(page, 'Deals')
    .getByRole('option', { name: /Clickmere renewal/ })
    .click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
  await expect(page.getByRole('heading', { level: 1, name: 'Clickmere renewal' })).toBeVisible()
  await expect(box(page)).toHaveValue('')
  await expect(list(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('arrow down twice and Enter opens the third result, and Escape closes the list', async ({ page }) => {
  const errors = watchConsole(page)
  const { deal } = await addThree(page, 'Keystrand')
  await page.goto('/pipeline')

  await box(page).fill('keystrand')
  await expect(list(page).getByRole('option')).toHaveCount(3)
  await expect(marked(page)).toHaveText(/Keystrand Holdings/)

  // Escape closes the list and leaves what was typed; an arrow key brings it back.
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(box(page)).toHaveValue('keystrand')
  await expect(page).toHaveURL(/\/pipeline$/)
  await page.keyboard.press('ArrowDown')
  await expect(marked(page)).toHaveText(/Keystrand Holdings/)

  await page.keyboard.press('ArrowDown')
  await expect(marked(page)).toHaveText(/Ada Keystrand/)
  await page.keyboard.press('ArrowDown')
  await expect(marked(page)).toHaveText(/Keystrand renewal/)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
  await expect(page.getByRole('heading', { level: 1, name: 'Keystrand renewal' })).toBeVisible()
  await expect(box(page)).toHaveValue('')
  await expect(list(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('nonsense reads "No matches."', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await box(page).fill('zzqxv nothing here')
  await expect(page.locator('.top-search-list')).toHaveText('No matches.')
  await expect(page.getByRole('option')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('the box is on every screen, and the list follows the theme in both modes', async ({ page }) => {
  const errors = watchConsole(page)
  const { organization } = await addThree(page, 'Themewick')
  await page.goto('/')

  for (const section of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section }).click()
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible()
    await expect(box(page)).toBeVisible()
  }
  await page.goto(`/organizations/${organization.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Themewick Holdings' })).toBeVisible()
  await expect(box(page)).toBeVisible()

  // The bar itself has no fill and no line (NAV-4): the page shows through it.
  const bar = page.locator('.topbar')
  await expect(bar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(bar).toHaveCSS('border-bottom-width', '0px')

  for (const [mode, colors] of [
    ['light', LIGHT],
    ['dark', DARK],
  ] as const) {
    if (mode === 'dark') {
      // The stored choice, read before the first paint (frontend/index.html). Set here and not by a
      // click, so this test does not lean on where the theme control sits.
      await page.evaluate(() => localStorage.setItem('accountable-mode', 'dark'))
      await page.reload()
    }
    await expect(page.locator('body'), mode).toHaveCSS('background-color', colors.page)
    await box(page).fill('themewick')
    await expect(list(page).getByRole('option'), mode).toHaveCount(3)
    await expect(box(page), mode).toHaveCSS('background-color', colors.raised)
    await expect(page.locator('.top-search-list'), mode).toHaveCSS('background-color', colors.raised)
    await expect(marked(page), mode).toHaveCSS('background-color', colors.marked)
    await box(page).fill('')
    await expect(list(page)).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('the search box sits 20 px from the top of the page, as in the mockup', async ({ page }) => {
  await page.goto('/')
  const place = (await box(page).boundingBox())!
  expect(place.y).toBe(20)
  expect(place.height).toBe(40)
})

test("a marked result's detail is in a text color that reads on the mark, in both modes", async ({ page }) => {
  await addThree(page, 'Tintwell')
  await page.goto('/')
  await box(page).fill('tintwell')
  const detail = marked(page).locator('.top-search-detail')
  await expect(marked(page)).toHaveText(/Tintwell Holdings/)
  // Slate's text version: 5.7:1 on the light mark and 6.7:1 on the dark one.
  await expect(detail).toHaveCSS('color', 'rgb(63, 95, 107)')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).click()
  await box(page).fill('tintwell ')
  await expect(marked(page)).toHaveText(/Tintwell Holdings/)
  await expect(detail).toHaveCSS('color', 'rgb(180, 204, 212)')
})

test.describe('on a short window', () => {
  test.use({ viewport: { width: 1440, height: 300 } })

  test('the first heading shows when the list opens and when the arrow keys come back to the top', async ({ page }) => {
    const errors = watchConsole(page)
    await addThree(page, 'Shortfall')
    await page.goto('/')
    await box(page).fill('shortfall')
    const heading = list(page).getByText('Organizations', { exact: true })
    const first = list(page).getByRole('option').first()
    const last = list(page).getByRole('option').last()
    /** One press for each step from one end of the list to the other. */
    const pressToTheEnd = async (key: 'ArrowDown' | 'ArrowUp') => {
      const steps = (await list(page).getByRole('option').count()) - 1
      for (let step = 0; step < steps; step++) await page.keyboard.press(key)
    }
    await expect(first).toHaveAttribute('aria-selected', 'true')
    await expect(heading).toBeInViewport({ ratio: 0.9 })

    // Down to the last result: the list scrolls and the first heading leaves.
    await pressToTheEnd('ArrowDown')
    await expect(last).toHaveAttribute('aria-selected', 'true')
    await expect(last).toBeInViewport({ ratio: 0.9 })
    await expect(heading).not.toBeInViewport({ ratio: 0.9 })

    await pressToTheEnd('ArrowUp')
    await expect(first).toHaveAttribute('aria-selected', 'true')
    await expect(heading).toBeInViewport({ ratio: 0.9 })

    // Typing more starts again from the top of the list.
    await pressToTheEnd('ArrowDown')
    await expect(heading).not.toBeInViewport({ ratio: 0.9 })
    await page.keyboard.type(' h')
    await expect(first).toHaveAttribute('aria-selected', 'true')
    await expect(heading).toBeInViewport({ ratio: 0.9 })
    expect(errors).toEqual([])
  })
})
