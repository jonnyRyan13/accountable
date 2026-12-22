import { expect, test } from '@playwright/test'
import { choose, createViaApi, dialog, fetchList, isoDay, row, search, watchConsole } from './helpers'

test('an organization page shows its details, contacts and deals, each linking to the record', async ({ page }) => {
  const errors = watchConsole(page)
  const organizations = await fetchList(page, 'organizations')
  const org = organizations.find((o) => o.name === 'Greyfield Insurance')
  const contacts = (await fetchList(page, 'contacts')).filter((c) => c.organization_id === org.id)
  const deals = (await fetchList(page, 'deals')).filter((d) => d.organization_id === org.id)

  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Greyfield Insurance' })).toBeVisible()
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' })
  await expect(trail).toHaveText('Organizations / Greyfield Insurance')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Financial services')

  const contactsPanel = page.getByRole('region', { name: 'Contacts' })
  await expect(contactsPanel.locator('tbody tr')).toHaveCount(contacts.length)
  for (const contact of contacts) await expect(contactsPanel).toContainText(contact.name)
  const dealsPanel = page.getByRole('region', { name: 'Deals' })
  await expect(dealsPanel.locator('tbody tr')).toHaveCount(deals.length)
  for (const deal of deals) await expect(dealsPanel).toContainText(deal.name)

  // A linked deal opens its page; the trail leads back to the table.
  await dealsPanel.getByRole('link', { name: deals[0].name }).click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deals[0].id}$`))
  await expect(page.getByRole('heading', { level: 1, name: deals[0].name })).toBeVisible()
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Deals' }).click()
  await expect(page).toHaveURL(/\/deals$/)
  expect(errors).toEqual([])
})

test('adding a contact and a deal from an organization sets them to it', async ({ page }) => {
  const org = await createViaApi(page, 'organizations', { name: 'Record Test Org' })
  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByText('No contacts yet.')).toBeVisible()
  await expect(page.getByText('No deals yet.')).toBeVisible()

  await page.getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveText(/Record Test Org/)
  await dialog(page).getByLabel('Name').fill('Rita Recorder')
  await dialog(page).getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('Rita Recorder')

  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveText(/Record Test Org/)
  await dialog(page).getByLabel('Name').fill('Record test deal')
  await choose(page, 'Main contact', 'Rita Recorder')
  await dialog(page).getByLabel('Value').fill('3000')
  await dialog(page).getByLabel('Expected close date').fill(isoDay(20))
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  const dealsPanel = page.getByRole('region', { name: 'Deals' })
  await expect(dealsPanel).toContainText('Record test deal')
  await expect(dealsPanel).toContainText('USD 3,000')

  // The deal's page links to its organization and main contact.
  await dealsPanel.getByRole('link', { name: 'Record test deal' }).click()
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: 'Record Test Org' })).toBeVisible()
  await details.getByRole('link', { name: 'Rita Recorder' }).click()

  // The contact's page links to their organization and lists the deal they are the main contact on.
  await expect(page.getByRole('heading', { level: 1, name: 'Rita Recorder' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText('Contacts / Rita Recorder')
  await expect(
    page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Record Test Org' }),
  ).toBeVisible()
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Record test deal')
})

test('a record page can be edited, survives a refresh, and Delete returns to the table', async ({ page }) => {
  const errors = watchConsole(page)
  const org = (await fetchList(page, 'organizations')).find((o) => o.name === 'Record Test Org')
  const deal = (await fetchList(page, 'deals')).find((d) => d.name === 'Record test deal')

  // Edit the deal on its page.
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit' }).click()
  await dialog(page).getByLabel('Name').fill('Record test deal renamed')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Record test deal renamed' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Record test deal renamed' })).toBeVisible()

  // Delete the deal: back to the Deals table.
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/deals$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()

  // Its address now says the record was deleted, with a link back.
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByText('This record was deleted')).toBeVisible()
  await page.getByRole('link', { name: 'Back to Deals' }).click()
  await expect(page).toHaveURL(/\/deals$/)

  // Delete the organization from its page: the dialog counts its contact, then back to the table.
  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Delete' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete Record Test Org?' })
  await expect(confirm).toContainText('This also deletes 1 contact.')
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
  await expect(row(page, 'Record Test Org')).toHaveCount(0)

  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByText('This record was deleted')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Organizations' })).toBeVisible()
  await page.goto('/contacts/999999')
  await expect(page.getByText('This record was deleted')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Contacts' })).toBeVisible()

  // The only console errors are the browser noting the three missing records it was asked for.
  expect(errors.filter((text) => !text.includes('404'))).toEqual([])
})

test('a contact page shows the organization and deals, and can be edited and deleted', async ({ page }) => {
  const org = (await fetchList(page, 'organizations')).find((o) => o.name === 'Lumen Studio')
  const contact = await createViaApi(page, 'contacts', { name: 'Carla Pageowner', organization_id: org.id })
  await page.goto(`/contacts/${contact.id}`)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Lead')
  await expect(page.getByText('Not the main contact on any deal.')).toBeVisible()

  await page.getByRole('button', { name: 'Edit' }).click()
  await dialog(page).getByLabel('Job title').fill('Chief Page Owner')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Chief Page Owner')

  await page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Lumen Studio' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lumen Studio' })).toBeVisible()
  await page.goBack()

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/contacts$/)
})

test('a deleted record reached with the Back button says it was deleted', async ({ page }) => {
  // A website typed without https:// is saved with it, so its link leaves the app.
  const org = await createViaApi(page, 'organizations', { name: 'Back Button Org', website: 'backbutton.example' })
  const deal = await createViaApi(page, 'deals', {
    name: 'Back button deal',
    organization_id: org.id,
    value: 1200,
    expected_close_date: isoDay(20),
  })
  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByRole('link', { name: 'backbutton.example' })).toHaveAttribute(
    'href',
    'https://backbutton.example',
  )

  // Open the deal from the organization's page, so the app holds a copy of it, and delete it there.
  await page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Back button deal' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Back button deal' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/deals$/)

  // Back goes to the deal's address without a reload. The copy the app still holds isn't shown.
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
  await expect(page.getByText('This record was deleted')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Back button deal' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0)

  // The same for a record deleted from its table after its page was open.
  await page.getByRole('link', { name: 'Back to Deals' }).click()
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`))
  await expect(page.getByRole('heading', { level: 1, name: 'Back Button Org' })).toBeVisible()
  await page.getByRole('link', { name: 'Organizations', exact: true }).first().click()
  await search(page, 'Back Button Org')
  await row(page, 'Back Button Org').getByRole('button', { name: 'Delete Back Button Org' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(row(page, 'Back Button Org')).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`))
  await expect(page.getByText('This record was deleted')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Organizations' })).toBeVisible()
})

test.describe('on a 1280 px window', () => {
  // What a 1280 px window has left once its scrollbar is taken off: the page's own minimum width.
  test.use({ viewport: { width: 1264, height: 800 } })

  test('an organization with long deal names and a late deal does not scroll sideways', async ({ page }) => {
    const errors = watchConsole(page)
    const org = await createViaApi(page, 'organizations', { name: 'Widewater Freight Lines', industry: 'Logistics' })
    await createViaApi(page, 'contacts', {
      name: 'Bartholomew Featherstonehaugh',
      organization_id: org.id,
      job_title: 'Head of Procurement',
      email: 'bartholomew.featherstonehaugh@widewaterfreightlines.example',
      status: 'Customer',
    })
    await createViaApi(page, 'deals', {
      name: 'Widewater Freight Lines add-on seats and support',
      organization_id: org.id,
      stage: 'Negotiation',
      value: 96000,
      expected_close_date: isoDay(-3),
    })

    await page.goto(`/organizations/${org.id}`)
    const deals = page.getByRole('region', { name: 'Deals' })
    await expect(deals).toContainText('Late')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    // Each panel ends where the page's own margin begins, 36 px from the window's edge.
    for (const name of ['Contacts', 'Deals']) {
      const box = (await page.getByRole('region', { name }).boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(1264 - 36)
    }
    expect(errors).toEqual([])
  })
})
