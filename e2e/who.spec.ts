import { expect, test, type Page } from '@playwright/test'
import {
  choose,
  createViaApi,
  dialog,
  fetchList,
  isoDay,
  row,
  search,
  shownDay,
  signedOut,
  signInAs,
  tokenOf,
  watchConsole,
} from './helpers'

const addedBy = (page: Page) => page.locator('.added-by')
const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' })
const entries = (page: Page) => timeline(page).locator('.entry')
const logForm = (page: Page) => page.getByRole('form', { name: 'Log activity' })

test('Dana adds an organization, and its page says she added it today', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Who Test Works')
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(dialog(page)).toHaveCount(0)

  await search(page, 'who test works')
  await row(page, 'Who Test Works').getByRole('link', { name: 'Who Test Works' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Who Test Works' })).toBeVisible()
  await expect(addedBy(page)).toHaveText(`Added by Dana Okafor on ${shownDay(0)}`)
  expect(errors).toEqual([])
})

test.describe('with Sam signed in', () => {
  test.use(signedOut)

  test('Sam edits an organization Dana added, and its page adds that he changed it last', async ({ page }) => {
    const errors = watchConsole(page)
    const added = await page.request.post('/api/organizations', {
      data: { name: 'Who Shared Org' },
      headers: tokenOf('Dana'),
    })
    expect(added.ok(), await added.text()).toBeTruthy()
    const org = await added.json()

    await page.goto(`/organizations/${org.id}`)
    await signInAs(page, 'Sam')
    await expect(addedBy(page)).toHaveText(`Added by Dana Okafor on ${shownDay(0)}`)

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await dialog(page).getByLabel('Notes').fill('Sam was here')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page)).toHaveCount(0)
    const line = `Added by Dana Okafor on ${shownDay(0)}, last changed by Sam Rivera on ${shownDay(0)}`
    await expect(addedBy(page)).toHaveText(line)

    await page.reload()
    await expect(addedBy(page)).toHaveText(line)
    expect(errors).toEqual([])
  })
})

test('Dana logs a call on a deal and moves it, and the timeline names her on both entries', async ({ page }) => {
  const errors = watchConsole(page)
  const org = await createViaApi(page, 'organizations', { name: 'Who Timeline Org' })
  const deal = await createViaApi(page, 'deals', {
    name: 'Who timeline deal',
    organization_id: org.id,
    value: 5000,
    expected_close_date: isoDay(30),
  })
  await page.goto(`/deals/${deal.id}`)

  await logForm(page).getByLabel('What happened').fill('Rang to agree the price')
  await logForm(page).getByRole('combobox', { name: 'Type' }).click()
  await page.getByRole('option', { name: 'Call', exact: true }).click()
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page)).toHaveCount(1)

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await choose(page, 'Stage', 'Proposal')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(entries(page)).toHaveCount(2)

  const call = entries(page).filter({ hasText: 'Rang to agree the price' })
  await expect(call.locator('.entry-who')).toHaveText('Dana Okafor')
  const move = entries(page).filter({ hasText: 'Moved from New to Proposal' })
  await expect(move).toContainText('Moved from New to Proposal by Dana Okafor')
  expect(errors).toEqual([])
})

test('a record from the sample data reads "Sample data"', async ({ page }) => {
  const errors = watchConsole(page)
  const org = (await fetchList(page, 'organizations')).find((o) => o.name === 'Kestrel Logistics')
  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Kestrel Logistics' })).toBeVisible()
  await expect(addedBy(page)).toHaveText('Sample data')
  await expect(addedBy(page)).not.toContainText('Added by')
  expect(errors).toEqual([])
})

test('the Organizations table and a Pipeline card show no names', async ({ page }) => {
  const errors = watchConsole(page)
  const org = await createViaApi(page, 'organizations', { name: 'Who Nameless Org' })
  const deal = await createViaApi(page, 'deals', {
    name: 'Who nameless deal',
    organization_id: org.id,
    value: 5000,
    expected_close_date: isoDay(30),
  })

  await page.goto('/organizations')
  await search(page, 'who nameless')
  await expect(row(page, 'Who Nameless Org')).toBeVisible()
  await expect(page.locator('table.table')).not.toContainText('Dana Okafor')
  await expect(page.locator('table.table')).not.toContainText('Added by')

  await page.goto('/pipeline')
  const card = page.locator(`[data-deal-id="${deal.id}"]`)
  await expect(card).toContainText('Who nameless deal')
  await expect(card).not.toContainText('Dana')
  await expect(page.locator('[data-stage="New"]')).not.toContainText('Dana Okafor')
  expect(errors).toEqual([])
})
