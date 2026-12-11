import { expect, test, type Page } from '@playwright/test'
import { choose, createViaApi, dialog, fetchList, isoDay, shownDay, watchConsole } from './helpers'

const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' })
const entries = (page: Page) => timeline(page).locator('.entry')
const logForm = (page: Page) => page.getByRole('form', { name: 'Log activity' })

/** An organization with a contact and a deal the contact is the main contact on. */
async function setUp(page: Page, tag: string) {
  const org = await createViaApi(page, 'organizations', { name: `${tag} Org` })
  const contact = await createViaApi(page, 'contacts', { name: `${tag} Contact`, organization_id: org.id })
  const deal = await createViaApi(page, 'deals', {
    name: `${tag} deal`,
    organization_id: org.id,
    contact_id: contact.id,
    value: 5000,
    expected_close_date: isoDay(30),
  })
  return { org, contact, deal }
}

async function pickType(page: Page, type: string) {
  await logForm(page).getByRole('combobox', { name: 'Type' }).click()
  await page.getByRole('option', { name: type, exact: true }).click()
}

test('logging an activity on a deal puts it at the top of the timeline, and it stays', async ({ page }) => {
  const errors = watchConsole(page)
  const { deal } = await setUp(page, 'Logging')
  await page.goto(`/deals/${deal.id}`)
  await expect(timeline(page)).toContainText('Nothing logged yet.')

  // A mistake is said beside the field and nothing is logged.
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(logForm(page).getByText('Say what happened.')).toBeVisible()
  await expect(entries(page)).toHaveCount(0)

  await logForm(page).getByLabel('What happened').fill('Talked through the proposal')
  await pickType(page, 'Call')
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page).first()).toContainText('Call')
  await expect(entries(page).first()).toContainText('Talked through the proposal')
  // "When" was left alone, so it is today.
  await expect(entries(page).first().locator('.when').first()).toContainText(shownDay(0))
  // The form is ready for the next one.
  await expect(logForm(page).getByLabel('What happened')).toHaveValue('')

  // One with its own time and a follow-up date.
  await logForm(page).getByLabel('What happened').fill('Sent the first draft')
  await pickType(page, 'Email')
  await logForm(page)
    .getByLabel('When')
    .fill(`${isoDay(-3)}T09:15`)
  await logForm(page).getByLabel('Follow up on').fill(isoDay(5))
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page)).toHaveCount(2)
  // Newest first: the earlier one goes below.
  await expect(entries(page).nth(0)).toContainText('Talked through the proposal')
  await expect(entries(page).nth(1)).toContainText('Sent the first draft')
  await expect(entries(page).nth(1)).toContainText(`${shownDay(-3)}, 09:15`)
  await expect(entries(page).nth(1)).toContainText(`Follow up on ${shownDay(5)}`)
  await expect(entries(page).nth(1).getByRole('checkbox')).not.toBeChecked()
  await expect(entries(page).nth(1).locator('.tag.overdue')).toHaveCount(0)

  await page.reload()
  await expect(entries(page)).toHaveCount(2)
  await expect(entries(page).nth(1)).toContainText('Sent the first draft')
  expect(errors).toEqual([])
})

test("a stage change appears in the deal's timeline", async ({ page }) => {
  const { deal } = await setUp(page, 'Staging')
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await choose(page, 'Stage', 'Proposal')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page).first()).toContainText('Moved from New to Proposal')
  await expect(entries(page).first()).toContainText(shownDay(0))
  // A stage change can't be edited or deleted.
  await expect(entries(page).first().getByRole('button')).toHaveCount(0)

  await page.request.post(`/api/deals/${deal.id}/move`, { data: { stage: 'Won', index: 0 } })
  await page.reload()
  await expect(entries(page)).toHaveCount(2)
  await expect(entries(page).first()).toContainText('Moved from Proposal to Won')
})

test("a contact's timeline holds their own activities and their deal's entries, which link to the deal", async ({
  page,
}) => {
  const { contact, deal } = await setUp(page, 'Sharing')
  await createViaApi(page, 'activities', {
    type: 'Note',
    description: 'Logged on the deal',
    deal_id: deal.id,
    happened_at: `${isoDay(-2)}T10:00`,
  })
  await page.request.patch(`/api/deals/${deal.id}`, { data: { stage: 'Qualified' } })

  await page.goto(`/contacts/${contact.id}`)
  await expect(entries(page)).toHaveCount(2)

  // Logged here, it goes against the contact.
  await logForm(page).getByLabel('What happened').fill('Met at the conference')
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page)).toHaveCount(3)
  const own = entries(page).filter({ hasText: 'Met at the conference' })
  await expect(own.getByRole('link')).toHaveCount(0)
  const saved = (await page.request.get(`/api/contacts/${contact.id}`).then((r) => r.json())).timeline.find(
    (entry: any) => entry.description === 'Met at the conference',
  )
  expect(saved).toMatchObject({ contact_id: contact.id, deal_id: null })

  const fromDeal = entries(page).filter({ hasText: 'Logged on the deal' })
  await expect(fromDeal.getByRole('link', { name: 'Sharing deal' })).toBeVisible()
  const change = entries(page).filter({ hasText: 'Moved from New to Qualified' })
  await expect(change.getByRole('link', { name: 'Sharing deal' })).toBeVisible()

  // The deal's own page doesn't show the contact's activity.
  await change.getByRole('link', { name: 'Sharing deal' }).click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
  await expect(entries(page)).toHaveCount(2)
  await expect(timeline(page)).not.toContainText('Met at the conference')
})

test('an activity can be edited and deleted from its entry', async ({ page }) => {
  const errors = watchConsole(page)
  const { deal } = await setUp(page, 'Editing')
  await createViaApi(page, 'activities', { type: 'Note', description: 'First wording', deal_id: deal.id })
  await createViaApi(page, 'activities', {
    type: 'Call',
    description: 'Keep this one',
    deal_id: deal.id,
    happened_at: `${isoDay(-1)}T08:00`,
  })
  await page.goto(`/deals/${deal.id}`)
  await expect(entries(page)).toHaveCount(2)

  await page.getByRole('button', { name: 'Edit: First wording' }).click()
  await expect(dialog(page).getByLabel('What happened')).toHaveValue('First wording')
  await dialog(page).getByLabel('What happened').fill('')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page).getByText('Say what happened.')).toBeVisible()
  await dialog(page).getByLabel('What happened').fill('Better wording')
  await choose(page, 'Type', 'Email')
  await dialog(page).getByLabel('Follow up on').fill(isoDay(-2))
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toHaveCount(0)
  const edited = entries(page).filter({ hasText: 'Better wording' })
  await expect(edited.locator('.tag.email')).toHaveText('Email')
  // Its follow-up date has passed, so it is tagged.
  await expect(edited.locator('.tag.overdue')).toHaveText('Overdue')
  await page.reload()
  await expect(entries(page).filter({ hasText: 'Better wording' })).toHaveCount(1)

  // Delete asks first, with no counts, and Cancel keeps it.
  await page.getByRole('button', { name: 'Delete: Better wording' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete this activity?' })
  await expect(confirm).not.toContainText('This also deletes')
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(entries(page)).toHaveCount(2)

  await page.getByRole('button', { name: 'Delete: Better wording' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page).first()).toContainText('Keep this one')
  await page.reload()
  await expect(entries(page)).toHaveCount(1)
  expect(errors).toEqual([])
})

test('a follow-up can be marked done, and undone', async ({ page }) => {
  const { deal } = await setUp(page, 'Following')
  const activity = await createViaApi(page, 'activities', {
    type: 'Call',
    description: 'Chase the signature',
    deal_id: deal.id,
    follow_up_date: isoDay(-1),
  })
  await page.goto(`/deals/${deal.id}`)
  const entry = entries(page).filter({ hasText: 'Chase the signature' })
  await expect(entry.locator('.tag.overdue')).toHaveText('Overdue')
  const box = entry.getByRole('checkbox', { name: 'Done: Chase the signature' })
  await expect(box).not.toBeChecked()

  await box.click()
  await expect(box).toBeChecked()
  // Done is no longer overdue.
  await expect(entry.locator('.tag.overdue')).toHaveCount(0)
  await expect
    .poll(async () => (await fetchTimeline(page, deal.id)).find((e: any) => e.id === activity.id).done)
    .toBe(true)
  await page.reload()
  await expect(entries(page).getByRole('checkbox')).toBeChecked()

  await entries(page).getByRole('checkbox').click()
  await expect(entries(page).getByRole('checkbox')).not.toBeChecked()
  await expect(entries(page).locator('.tag.overdue')).toHaveText('Overdue')
})

async function fetchTimeline(page: Page, dealId: number) {
  return (await page.request.get(`/api/deals/${dealId}`).then((r) => r.json())).timeline
}

test('the sample data fills the timelines', async ({ page }) => {
  const deals = await fetchList(page, 'deals')
  const won = deals.find((deal) => deal.stage === 'Won')
  await page.goto(`/deals/${won.id}`)
  await expect(entries(page).filter({ hasText: /Moved from \w+ to Won/ })).toHaveCount(1)
})
