import { expect, test } from '@playwright/test'
import {
  choose,
  createViaApi,
  dialog,
  fetchList,
  firstColumn,
  isoDay,
  row,
  search,
  shownDay,
  watchConsole,
} from './helpers'

test.describe('Organizations table', () => {
  test('add, search, edit and delete, and each change is there after a reload', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/organizations')
    const before = (await fetchList(page, 'organizations')).length
    await expect(page.getByRole('status')).toHaveText(`${before} organizations`)

    // Add
    await page.getByRole('button', { name: 'Add organization' }).click()
    await dialog(page).getByLabel('Name').fill('Zephyr Test Works')
    await dialog(page).getByLabel('Website').fill('https://zephyr.example')
    await choose(page, 'Industry', 'Technology')
    await dialog(page).getByLabel('Notes').fill('Added by the end-to-end test')
    await dialog(page).getByRole('button', { name: 'Add organization' }).click()
    await expect(dialog(page)).toHaveCount(0)

    // Search
    await search(page, 'zephyr test')
    await expect(page.getByRole('status')).toHaveText(`1 of ${before + 1} organizations`)
    await expect(row(page, 'Zephyr Test Works')).toContainText('Technology')
    await expect(row(page, 'Zephyr Test Works')).toContainText('USD 0')

    // The search is in the address, and both survive a reload.
    await expect(page).toHaveURL(/q=zephyr\+test/)
    await page.reload()
    await expect(page.getByRole('searchbox')).toHaveValue('zephyr test')
    await expect(row(page, 'Zephyr Test Works')).toBeVisible()

    // Edit
    await page.getByRole('button', { name: 'Edit Zephyr Test Works' }).click()
    await expect(dialog(page).getByLabel('Name')).toHaveValue('Zephyr Test Works')
    await dialog(page).getByLabel('Name').fill('Zephyr Test Group')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(row(page, 'Zephyr Test Group')).toBeVisible()
    await page.reload()
    await expect(row(page, 'Zephyr Test Group')).toBeVisible()

    // Give it linked records, so the delete dialog has something to count.
    const org = (await fetchList(page, 'organizations')).find((o) => o.name === 'Zephyr Test Group')
    const contact = await createViaApi(page, 'contacts', { name: 'Zed Linked', organization_id: org.id })
    await createViaApi(page, 'contacts', { name: 'Zoe Linked', organization_id: org.id })
    const deal = await createViaApi(page, 'deals', {
      name: 'Zephyr linked deal',
      organization_id: org.id,
      contact_id: contact.id,
      value: 1000,
      expected_close_date: '2030-01-01',
    })
    await createViaApi(page, 'activities', { type: 'Note', description: 'x', deal_id: deal.id })
    await createViaApi(page, 'activities', { type: 'Call', description: 'y', contact_id: contact.id })
    await page.reload()
    await expect(row(page, 'Zephyr Test Group')).toContainText('USD 1,000')

    // Delete asks first, names the record, and says what goes with it.
    await page.getByRole('button', { name: 'Delete Zephyr Test Group' }).click()
    const confirm = page.getByRole('alertdialog', { name: 'Delete Zephyr Test Group?' })
    await expect(confirm).toContainText('This also deletes 2 contacts, 1 deal and 2 activities.')
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()

    // Escape cancels.
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(row(page, 'Zephyr Test Group')).toBeVisible()

    await page.getByRole('button', { name: 'Delete Zephyr Test Group' }).click()
    await confirm.getByRole('button', { name: 'Delete' }).click()
    await expect(confirm).toHaveCount(0)
    await expect(page.getByText('No organizations match "zephyr test".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.getByRole('status')).toHaveText(`${before} organizations`)

    // The linked records went too.
    expect((await fetchList(page, 'contacts')).some((c) => c.name.endsWith('Linked'))).toBe(false)
    expect((await fetchList(page, 'deals')).some((d) => d.name === 'Zephyr linked deal')).toBe(false)
    await page.reload()
    await expect(page.getByRole('status')).toHaveText(`${before} organizations`)
    expect(errors).toEqual([])
  })

  test('sorting by a heading uses values, shows the direction and stays in the address', async ({ page }) => {
    await page.goto('/organizations')
    const organizations = await fetchList(page, 'organizations')
    const byName = organizations.map((o) => o.name).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    // The first page of 25, in name order.
    expect(await firstColumn(page)).toEqual(byName.slice(0, 25))
    await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')

    const heading = page.getByRole('columnheader', { name: 'Open value' })
    await heading.getByRole('button').click()
    await expect(heading).toHaveAttribute('aria-sort', 'ascending')
    const smallest = Math.min(...organizations.map((o) => o.open_value))
    const largest = Math.max(...organizations.map((o) => o.open_value))
    await expect(page.locator('table.table tbody tr').first()).toContainText(`USD ${smallest.toLocaleString('en-US')}`)

    await heading.getByRole('button').click()
    await expect(heading).toHaveAttribute('aria-sort', 'descending')
    await expect(page.locator('table.table tbody tr').first()).toContainText(`USD ${largest.toLocaleString('en-US')}`)
    await expect(page).toHaveURL(/sort=open_value&dir=desc/)

    await page.reload()
    await expect(page.getByRole('columnheader', { name: 'Open value' })).toHaveAttribute('aria-sort', 'descending')
    await expect(page.locator('table.table tbody tr').first()).toContainText(`USD ${largest.toLocaleString('en-US')}`)
  })

  test('a form mistake shows beside its field and nothing is saved', async ({ page }) => {
    await page.goto('/organizations')
    const before = (await fetchList(page, 'organizations')).length
    await page.getByRole('button', { name: 'Add organization' }).click()
    await dialog(page).getByRole('button', { name: 'Add organization' }).click()
    await expect(dialog(page).getByText('Enter a name.')).toBeVisible()
    await expect(dialog(page).getByLabel('Name')).toHaveAttribute('aria-invalid', 'true')
    expect((await fetchList(page, 'organizations')).length).toBe(before)
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog(page)).toHaveCount(0)
  })

  test('clicking a name opens the record page', async ({ page }) => {
    await page.goto('/organizations')
    await page.getByRole('link', { name: 'Alder & Finch' }).click()
    await expect(page).toHaveURL(/\/organizations\/\d+$/)
  })
})

test.describe('Contacts table', () => {
  test('add, search, edit and delete, and each change is there after a reload', async ({ page }) => {
    await page.goto('/contacts')
    const before = (await fetchList(page, 'contacts')).length

    await page.getByRole('button', { name: 'Add contact' }).click()
    await dialog(page).getByLabel('Name').fill('Quentin Testerson')
    await dialog(page).getByLabel('Email').fill('quentin@testerson.example')
    await dialog(page).getByLabel('Job title').fill('Head of Testing')
    await choose(page, 'Organization', 'Lumen Studio')
    await dialog(page).getByRole('button', { name: 'Add contact' }).click()
    await expect(dialog(page)).toHaveCount(0)

    await search(page, 'testerson')
    await expect(page.getByRole('status')).toHaveText(`1 of ${before + 1} contacts`)
    const added = row(page, 'Quentin Testerson')
    await expect(added).toContainText('Lumen Studio')
    await expect(added).toContainText('Head of Testing')
    // A new contact starts as a lead.
    await expect(added).toContainText('Lead')

    await page.reload()
    await expect(row(page, 'Quentin Testerson')).toBeVisible()

    // Edit: make them a customer.
    await page.getByRole('button', { name: 'Edit Quentin Testerson' }).click()
    await choose(page, 'Status', 'Customer')
    await dialog(page).getByLabel('Phone').fill('+1 202 555 0199')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(row(page, 'Quentin Testerson')).toContainText('Customer')
    await page.reload()
    await expect(row(page, 'Quentin Testerson')).toContainText('+1 202 555 0199')

    // Delete: nothing linked, so no counts.
    await page.getByRole('button', { name: 'Delete Quentin Testerson' }).click()
    const confirm = page.getByRole('alertdialog', { name: 'Delete Quentin Testerson?' })
    await expect(confirm.getByRole('button', { name: 'Delete' })).toBeEnabled()
    await expect(confirm).not.toContainText('This also deletes')
    await confirm.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('No contacts match "testerson".')).toBeVisible()
    await page.reload()
    await expect(page.getByText('No contacts match "testerson".')).toBeVisible()
    expect((await fetchList(page, 'contacts')).length).toBe(before)
  })

  test('the status filter shows each status with its count', async ({ page }) => {
    await page.goto('/contacts')
    const contacts = await fetchList(page, 'contacts')
    const filter = page.getByRole('group', { name: 'Status' })
    await expect(filter.getByRole('button', { name: /^All/ })).toContainText(String(contacts.length))

    for (const status of ['Lead', 'Qualified', 'Customer']) {
      const expected = contacts.filter((c) => c.status === status).length
      const pill = filter.getByRole('button', { name: new RegExp(`^${status}`) })
      await expect(pill).toContainText(String(expected))
      await pill.click()
      await expect(pill).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('status')).toHaveText(`${expected} of ${contacts.length} contacts`)
      const statuses = await page.locator('table.table tbody tr td:nth-child(6)').allTextContents()
      expect(statuses.length).toBeGreaterThan(0)
      expect(new Set(statuses.map((text) => text.trim()))).toEqual(new Set([status]))
    }

    // The filter is in the address: it survives a reload, and the back button after opening a contact.
    await expect(page).toHaveURL(/filter=Customer/)
    await page.reload()
    await expect(filter.getByRole('button', { name: /^Customer/ })).toHaveAttribute('aria-pressed', 'true')
    await page.locator('table.table tbody tr td:first-child a').first().click()
    await expect(page).toHaveURL(/\/contacts\/\d+$/)
    await page.goBack()
    await expect(filter.getByRole('button', { name: /^Customer/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('25 rows a page, and the page is kept in the address', async ({ page }) => {
    await page.goto('/contacts')
    const total = (await fetchList(page, 'contacts')).length
    const pages = Math.ceil(total / 25)
    await expect(page.locator('table.table tbody tr')).toHaveCount(25)
    await expect(page.getByText(`Page 1 of ${pages}`)).toBeVisible()
    const firstPage = await firstColumn(page)
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText(`Page 2 of ${pages}`)).toBeVisible()
    await expect(page).toHaveURL(/page=2/)
    expect(await firstColumn(page)).not.toEqual(firstPage)
    await page.reload()
    await expect(page.getByText(`Page 2 of ${pages}`)).toBeVisible()
    // Searching goes back to the first page.
    await search(page, 'a')
    await expect(page).not.toHaveURL(/page=2/)
  })

  test('search matches any text column, ignoring case', async ({ page }) => {
    await page.goto('/contacts')
    const contacts = await fetchList(page, 'contacts')
    const atLumen = contacts.filter((c) => c.organization_name === 'Lumen Studio').length
    await search(page, 'LUMEN STUDIO')
    await expect(page.locator('table.table tbody tr')).toHaveCount(atLumen)
    await search(page, 'no such person anywhere')
    await expect(page.getByText('No contacts match "no such person anywhere".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.getByRole('searchbox')).toHaveValue('')
    await expect(page.getByRole('status')).toHaveText(`${contacts.length} contacts`)
  })

  test('an email that is not an email is refused beside the field', async ({ page }) => {
    await page.goto('/contacts')
    await page.getByRole('button', { name: 'Add contact' }).click()
    await dialog(page).getByLabel('Name').fill('Bad Email')
    await dialog(page).getByLabel('Email').fill('not-an-email')
    await dialog(page).getByRole('button', { name: 'Add contact' }).click()
    await expect(dialog(page).getByText('Enter an email address, such as name@company.com.')).toBeVisible()
    expect((await fetchList(page, 'contacts')).some((c) => c.name === 'Bad Email')).toBe(false)
  })
})

test.describe('Deals table', () => {
  test('add, search, edit and delete, and each change is there after a reload', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/deals')
    const before = (await fetchList(page, 'deals')).length

    // Add: the organization is picked first, then one of its contacts.
    await page.getByRole('button', { name: 'Add deal' }).click()
    await expect(dialog(page).getByRole('combobox', { name: 'Main contact' })).toBeDisabled()
    await dialog(page).getByLabel('Name').fill('Yarrow test deal')
    await choose(page, 'Organization', 'Lumen Studio')
    const contacts = await fetchList(page, 'contacts')
    const atLumen = contacts.filter((c) => c.organization_name === 'Lumen Studio')
    const elsewhere = contacts.find((c) => c.organization_name === 'Castell Dental')
    await dialog(page).getByRole('combobox', { name: 'Main contact' }).click()
    await expect(page.getByRole('option')).toHaveCount(atLumen.length + 1)
    await expect(page.getByRole('option', { name: elsewhere.name, exact: true })).toHaveCount(0)
    await page.getByRole('option', { name: atLumen[0].name, exact: true }).click()
    await dialog(page).getByLabel('Value').fill('12500')
    await dialog(page).getByLabel('Expected close date').fill(isoDay(40))
    await dialog(page).getByRole('button', { name: 'Add deal' }).click()
    await expect(dialog(page)).toHaveCount(0)

    await search(page, 'yarrow')
    await expect(page.getByRole('status')).toHaveText(`1 of ${before + 1} deals`)
    const added = row(page, 'Yarrow test deal')
    await expect(added).toContainText('Lumen Studio')
    await expect(added).toContainText(atLumen[0].name)
    // A new deal starts at New, with New's usual probability.
    await expect(added).toContainText('New')
    await expect(added).toContainText('10%')
    await expect(added).toContainText('USD 12,500')
    await expect(added).toContainText(shownDay(40))
    await page.reload()
    await expect(row(page, 'Yarrow test deal')).toBeVisible()

    // Edit: changing the stage sets its usual probability.
    await page.getByRole('button', { name: 'Edit Yarrow test deal' }).click()
    await choose(page, 'Stage', 'Proposal')
    await expect(dialog(page).getByLabel('Probability of close')).toHaveValue('50')
    await dialog(page).getByLabel('Value').fill('14000')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(row(page, 'Yarrow test deal')).toContainText('Proposal')
    await expect(row(page, 'Yarrow test deal')).toContainText('50%')
    await expect(row(page, 'Yarrow test deal')).toContainText('USD 14,000')

    // A probability set by hand is kept.
    await page.getByRole('button', { name: 'Edit Yarrow test deal' }).click()
    await dialog(page).getByLabel('Probability of close').fill('65')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(row(page, 'Yarrow test deal')).toContainText('65%')
    await page.reload()
    await expect(row(page, 'Yarrow test deal')).toContainText('65%')

    // Delete, with the counts dialog.
    const deal = (await fetchList(page, 'deals')).find((d) => d.name === 'Yarrow test deal')
    await createViaApi(page, 'activities', { type: 'Note', description: 'x', deal_id: deal.id })
    await page.getByRole('button', { name: 'Delete Yarrow test deal' }).click()
    const confirm = page.getByRole('alertdialog', { name: 'Delete Yarrow test deal?' })
    await expect(confirm).toContainText('This also deletes 1 activity.')
    await confirm.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('No deals match "yarrow".')).toBeVisible()
    await page.reload()
    await expect(page.getByText('No deals match "yarrow".')).toBeVisible()
    expect((await fetchList(page, 'deals')).length).toBe(before)
    expect(errors).toEqual([])
  })

  test('the default order is close date, soonest first, and money sorts by value', async ({ page }) => {
    await page.goto('/deals')
    const deals = await fetchList(page, 'deals')
    await expect(page.getByRole('columnheader', { name: 'Close date' })).toHaveAttribute('aria-sort', 'ascending')
    const soonest = [...deals].sort((a, b) => a.close_date.localeCompare(b.close_date))[0]
    await expect(page.locator('table.table tbody tr').first()).toContainText(soonest.name)

    const heading = page.getByRole('columnheader', { name: 'Value' })
    await heading.getByRole('button').click()
    await heading.getByRole('button').click()
    await expect(heading).toHaveAttribute('aria-sort', 'descending')
    const largest = Math.max(...deals.map((d) => d.value))
    await expect(page.locator('table.table tbody tr').first()).toContainText(`USD ${largest.toLocaleString('en-US')}`)
  })

  test('the stage filter: All, Open, Won, Lost and each stage', async ({ page }) => {
    await page.goto('/deals')
    const deals = await fetchList(page, 'deals')
    const filter = page.getByRole('group', { name: 'Stage' })
    const expected: Record<string, number> = {
      Open: deals.filter((d) => d.is_open).length,
      Won: deals.filter((d) => d.stage === 'Won').length,
      Lost: deals.filter((d) => d.stage === 'Lost').length,
      New: deals.filter((d) => d.stage === 'New').length,
      Qualified: deals.filter((d) => d.stage === 'Qualified').length,
      Proposal: deals.filter((d) => d.stage === 'Proposal').length,
      Negotiation: deals.filter((d) => d.stage === 'Negotiation').length,
    }
    for (const [name, count] of Object.entries(expected)) {
      await filter.getByRole('button', { name: new RegExp(`^${name}`) }).click()
      await expect(page.getByRole('status')).toHaveText(`${count} of ${deals.length} deals`)
      if (name !== 'Open') {
        // Two stages can hold the same number of deals, so wait for the rows themselves to change.
        await expect
          .poll(async () => {
            const stages = await page.locator('table.table tbody tr td:nth-child(4)').allTextContents()
            return [...new Set(stages.map((text) => text.trim()))]
          })
          .toEqual([name])
      }
    }
    await filter.getByRole('button', { name: /^All/ }).click()
    await expect(page.getByRole('status')).toHaveText(`${deals.length} deals`)

    // The filter can be opened straight from an address, as the pipeline's older-deals link does.
    await page.goto('/deals?filter=Won')
    await expect(filter.getByRole('button', { name: /^Won/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('status')).toHaveText(`${expected.Won} of ${deals.length} deals`)
  })

  test('a late deal has a Late tag beside its date, and others do not', async ({ page }) => {
    await page.goto('/deals?filter=Open')
    const deals = await fetchList(page, 'deals')
    const late = deals.filter((d) => d.is_late)
    expect(late.length).toBeGreaterThan(0)
    await expect(page.locator('table.table tbody .tag.late')).toHaveCount(late.length)
    const lateRow = row(page, late[0].name)
    await expect(lateRow.locator('.tag.late')).toHaveText('Late')
    await expect(lateRow.locator('.late-date')).toHaveCSS('color', 'rgb(199, 44, 82)')
    const onTime = deals.find((d) => d.is_open && !d.is_late)
    await expect(row(page, onTime.name).locator('.tag.late')).toHaveCount(0)
  })

  test('form mistakes show beside their fields and nothing is saved', async ({ page }) => {
    await page.goto('/deals')
    const before = (await fetchList(page, 'deals')).length
    await page.getByRole('button', { name: 'Add deal' }).click()
    await dialog(page).getByRole('button', { name: 'Add deal' }).click()
    await expect(dialog(page).getByText('Enter a name.')).toBeVisible()
    await expect(dialog(page).getByText('Choose an organization.')).toBeVisible()
    await expect(dialog(page).getByText('Enter a value in US dollars.')).toBeVisible()
    await expect(dialog(page).getByText('Enter the date you expect it to close.')).toBeVisible()
    await dialog(page).getByLabel('Value').fill('-5')
    await dialog(page).getByRole('button', { name: 'Add deal' }).click()
    await expect(dialog(page).getByText('Enter whole dollars, zero or more.')).toBeVisible()
    expect((await fetchList(page, 'deals')).length).toBe(before)
  })

  test('the probability of a won deal cannot be edited', async ({ page }) => {
    await page.goto('/deals?filter=Won')
    await page.locator('table.table tbody tr').first().getByRole('button', { name: /^Edit/ }).click()
    await expect(dialog(page).getByLabel('Probability of close')).toBeDisabled()
    await expect(dialog(page).getByLabel('Probability of close')).toHaveValue('100')
  })
})
