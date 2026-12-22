import { expect, test, type Locator, type Page } from '@playwright/test'
import { createViaApi, dialog, fetchList, isoDay, usd, watchConsole } from './helpers'

const OPEN = ['New', 'Qualified', 'Proposal', 'Negotiation']

async function fetchBoard(page: Page) {
  const response = await page.request.get('/api/pipeline')
  expect(response.ok()).toBeTruthy()
  return response.json()
}

function stageOf(board: any, stage: string) {
  return [...board.columns, ...board.closed].find((column: any) => column.stage === stage)
}

const column = (page: Page, stage: string) => page.locator(`[data-stage="${stage}"]`)
const card = (page: Page, id: number) => page.locator(`[data-deal-id="${id}"]`)
/** The message at the bottom of the screen, and its Undo button. */
const message = (page: Page, text: string) => page.locator('.toast-message', { hasText: text })
const undoButton = (page: Page) => page.locator('.toast').getByRole('button', { name: 'Undo', exact: true })

async function openBoard(page: Page) {
  await page.goto('/pipeline')
  await expect(column(page, 'New')).toBeVisible()
}

/** The deal ids in a column, top to bottom, as the page shows them. */
async function shownIds(page: Page, stage: string): Promise<number[]> {
  const ids = await column(page, stage)
    .locator('[data-deal-id]')
    .evaluateAll((cards) => cards.map((element) => Number(element.getAttribute('data-deal-id'))))
  return ids
}

/** Drag with the mouse, in steps, the way a person does. `at` is how far down the target to drop. */
async function drag(page: Page, source: Locator, target: Locator, at = 0.5, release = true) {
  // A card can't be picked up until the last one dropped has settled.
  await expect(page.locator('.drag-ghost')).toHaveCount(0)
  await source.scrollIntoViewIfNeeded()
  const from = (await source.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 })
  const to = (await target.boundingBox())!
  const x = to.x + to.width / 2
  const y = to.y + to.height * at
  await page.mouse.move(x, y, { steps: 15 })
  await page.mouse.move(x, y + 1, { steps: 2 })
  await page.waitForTimeout(100)
  if (release) await page.mouse.up()
}

/** A key press at a person's pace: dnd-kit takes a moment to act on each one. */
async function key(page: Page, name: string) {
  await page.keyboard.press(name)
  await page.waitForTimeout(150)
}

async function newDeal(page: Page, name: string, more: object = {}) {
  const org = (await fetchList(page, 'organizations'))[0]
  return createViaApi(page, 'deals', {
    name,
    organization_id: org.id,
    value: 10000,
    expected_close_date: isoDay(30),
    ...more,
  })
}

// Tall enough that every column's last card is on screen, however many deals earlier tests added.
test.use({ viewport: { width: 1600, height: 1800 } })

test('the board shows five columns with the figures for each and for all open deals', async ({ page }) => {
  const errors = watchConsole(page)
  await openBoard(page)
  const board = await fetchBoard(page)

  await expect(page.locator('.board > .col')).toHaveCount(5)
  await expect(page.locator('.board > .col h2')).toHaveText([...OPEN, 'Won', 'Lost'])
  await expect(page.getByTestId('open-value')).toHaveText(usd(board.open.value))
  await expect(page.getByTestId('open-expected')).toHaveText(usd(board.open.expected_revenue))
  await expect(page.getByTestId('open-count')).toHaveText(String(board.open.count))

  for (const stage of OPEN) {
    const data = stageOf(board, stage)
    const head = column(page, stage).locator('.col-head')
    await expect(head).toContainText(`${data.count} deals`)
    await expect(head.locator('.col-value')).toHaveText(usd(data.value))
    await expect(head.locator('.col-exp')).toHaveText(`${usd(data.expected_revenue)} expected`)
    expect(await shownIds(page, stage)).toEqual(data.deals.map((deal: any) => deal.id))
    await expect(page.locator('.split-legend')).toContainText(`${stage}${usd(data.value)}`)
  }
  for (const stage of ['Won', 'Lost']) {
    const data = stageOf(board, stage)
    await expect(column(page, stage)).toContainText(`${data.count} in 30 days`)
    await expect(column(page, stage).locator('.col-value')).toHaveText(usd(data.value))
    await expect(column(page, stage).getByRole('link', { name: `${data.older_count} older deals` })).toBeVisible()
  }

  // An open card: name, organization, value, date and probability. A late one has the tag and a Raspberry date.
  const late = board.columns.flatMap((c: any) => c.deals).find((deal: any) => deal.is_late)
  await expect(card(page, late.id)).toContainText(late.name)
  await expect(card(page, late.id)).toContainText(late.organization_name)
  await expect(card(page, late.id)).toContainText(usd(late.value))
  await expect(card(page, late.id)).toContainText(`${late.probability}%`)
  await expect(card(page, late.id).locator('.tag.late')).toHaveText('Late')
  await expect(card(page, late.id).locator('.when')).toHaveCSS('color', 'rgb(199, 44, 82)')
  // A closed one is a compact row.
  const won = stageOf(board, 'Won').deals[0]
  await expect(card(page, won.id)).toContainText('Closed')
  expect(errors).toEqual([])
})

test('dragging a card to another column changes every figure at once, then saves', async ({ page }) => {
  const errors = watchConsole(page)
  const deal = await newDeal(page, 'Drag test deal', { value: 20000 })
  await openBoard(page)
  const before = await fetchBoard(page)

  // Hold the save back, to see that the figures don't wait for it.
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  await drag(page, card(page, deal.id), column(page, 'Proposal').locator('.add'))
  const proposal = stageOf(before, 'Proposal')
  const fresh = stageOf(before, 'New')
  await expect(column(page, 'Proposal').locator('.col-head')).toContainText(`${proposal.count + 1} deals`)
  await expect(column(page, 'Proposal').locator('.col-value')).toHaveText(usd(proposal.value + 20000))
  // The deal takes Proposal's usual 50%.
  await expect(column(page, 'Proposal').locator('.col-exp')).toHaveText(
    `${usd(proposal.expected_revenue + 10000)} expected`,
  )
  await expect(column(page, 'New').locator('.col-value')).toHaveText(usd(fresh.value - 20000))
  await expect(page.getByTestId('open-value')).toHaveText(usd(before.open.value))
  await expect(page.getByTestId('open-expected')).toHaveText(usd(before.open.expected_revenue + 8000))
  await expect(card(page, deal.id)).toContainText('50%')
  expect(stageOf(await fetchBoard(page), 'New').deals.map((d: any) => d.id)).toContain(deal.id)

  release()
  await expect(message(page, 'Drag test deal moved to Proposal')).toBeVisible()
  await expect(undoButton(page)).toBeVisible()

  // Dropped below the last card, it is last; and it is still there after a refresh.
  await page.unroute('**/api/deals/*/move')
  await page.reload()
  await expect(column(page, 'New')).toBeVisible()
  const after = await fetchBoard(page)
  expect(stageOf(after, 'Proposal').deals.at(-1).id).toBe(deal.id)
  expect((await shownIds(page, 'Proposal')).at(-1)).toBe(deal.id)
  await expect(page.getByTestId('open-expected')).toHaveText(usd(before.open.expected_revenue + 8000))
  expect(errors).toEqual([])
})

test('Undo puts the card, its stage and its probability back, and removes the stage change', async ({ page }) => {
  const deal = await newDeal(page, 'Undo test deal', { probability: 35 })
  const second = await newDeal(page, 'Undo neighbour')
  await openBoard(page)
  const before = await fetchBoard(page)
  expect(
    stageOf(before, 'New')
      .deals.slice(0, 2)
      .map((d: any) => d.id),
  ).toEqual([second.id, deal.id])

  await drag(page, card(page, deal.id), column(page, 'Won'), 0.2)
  await expect(message(page, 'Undo test deal moved to Won')).toBeVisible()
  await expect(column(page, 'Won').locator(`[data-deal-id="${deal.id}"]`)).toContainText('Closed')
  await expect(page.getByTestId('open-count')).toHaveText(String(before.open.count - 1))
  await expect
    .poll(async () => (await page.request.get(`/api/deals/${deal.id}`).then((r) => r.json())).stage)
    .toBe('Won')

  await undoButton(page).click()
  await expect(column(page, 'New').locator(`[data-deal-id="${deal.id}"]`)).toContainText('35%')
  await expect(page.getByTestId('open-count')).toHaveText(String(before.open.count))
  await expect(page.getByTestId('open-expected')).toHaveText(usd(before.open.expected_revenue))
  await expect
    .poll(async () =>
      stageOf(await fetchBoard(page), 'New')
        .deals.slice(0, 2)
        .map((d: any) => d.id),
    )
    .toEqual([second.id, deal.id])
  const saved = await page.request.get(`/api/deals/${deal.id}`).then((r) => r.json())
  expect(saved).toMatchObject({ stage: 'New', probability: 35, closed_on: null, expected_close_date: isoDay(30) })
  await page.reload()
  await expect(column(page, 'New').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible()
  expect((await shownIds(page, 'New')).slice(0, 2)).toEqual([second.id, deal.id])
})

test('a card can be put in a new place in its own column, with no message, and stays there', async ({ page }) => {
  const errors = watchConsole(page)
  const first = await newDeal(page, 'Order test A', { stage: 'Qualified' })
  await openBoard(page)
  const before = await shownIds(page, 'Qualified')
  expect(before[0]).toBe(first.id)

  // Drag the top card down onto the third.
  await drag(page, card(page, first.id), card(page, before[2]), 0.8)
  const expected = [before[1], before[2], first.id, ...before.slice(3)]
  await expect.poll(() => shownIds(page, 'Qualified')).toEqual(expected)
  await expect
    .poll(async () => stageOf(await fetchBoard(page), 'Qualified').deals.map((d: any) => d.id))
    .toEqual(expected)
  await expect(undoButton(page)).toHaveCount(0)
  await page.reload()
  await expect(column(page, 'Qualified')).toBeVisible()
  expect(await shownIds(page, 'Qualified')).toEqual(expected)
  expect(errors).toEqual([])
})

test('a card dropped between two cards of another column lands there', async ({ page }) => {
  const deal = await newDeal(page, 'Place test deal')
  await openBoard(page)
  const target = await shownIds(page, 'Negotiation')

  // Onto the upper part of the second card: it goes in above it.
  await drag(page, card(page, deal.id), card(page, target[1]), 0.2)
  const expected = [target[0], deal.id, ...target.slice(1)]
  await expect.poll(() => shownIds(page, 'Negotiation')).toEqual(expected)
  await expect
    .poll(async () => stageOf(await fetchBoard(page), 'Negotiation').deals.map((d: any) => d.id))
    .toEqual(expected)
  await expect(card(page, deal.id)).toContainText('75%')
})

test('Won and Lost are separate places to drop, and each lights up under a card', async ({ page }) => {
  const toLose = await newDeal(page, 'Lost box deal', { value: 7000 })
  const toWin = await newDeal(page, 'Won box deal', { value: 9000 })
  await openBoard(page)
  const before = await fetchBoard(page)

  await drag(page, card(page, toLose.id), column(page, 'Lost'), 0.5, false)
  await expect(column(page, 'Lost')).toHaveClass(/over/)
  await expect(column(page, 'Won')).not.toHaveClass(/over/)
  // Nothing is counted until the card is dropped.
  await expect(column(page, 'Lost').locator('.col-value')).toHaveText(usd(stageOf(before, 'Lost').value))
  await expect(page.getByTestId('open-count')).toHaveText(String(before.open.count))
  await page.mouse.up()
  await expect(message(page, 'Lost box deal moved to Lost')).toBeVisible()
  await expect(column(page, 'Lost').locator('.col-value')).toHaveText(usd(stageOf(before, 'Lost').value + 7000))
  await expect(column(page, 'Lost')).not.toHaveClass(/over/)

  await drag(page, card(page, toWin.id), column(page, 'Won'), 0.5, false)
  await expect(column(page, 'Won')).toHaveClass(/over/)
  await expect(column(page, 'Lost')).not.toHaveClass(/over/)
  await page.mouse.up()
  await expect(message(page, 'Won box deal moved to Won')).toBeVisible()
  await expect(column(page, 'Won').locator('.col-value')).toHaveText(usd(stageOf(before, 'Won').value + 9000))
  await expect(page.getByTestId('open-count')).toHaveText(String(before.open.count - 2))

  await expect
    .poll(async () => {
      const board = await fetchBoard(page)
      return [stageOf(board, 'Won').deals[0].id, stageOf(board, 'Lost').deals[0].id]
    })
    .toEqual([toWin.id, toLose.id])
  const won = await page.request.get(`/api/deals/${toWin.id}`).then((r) => r.json())
  expect(won).toMatchObject({ stage: 'Won', probability: 100, closed_on: isoDay(0), stage_before_close: 'New' })

  // A closed row can be dragged back out, which reopens the deal.
  await drag(page, card(page, toWin.id), column(page, 'Qualified').locator('[data-deal-id]').first(), 0.2)
  await expect(message(page, 'Won box deal moved to Qualified')).toBeVisible()
  await expect
    .poll(async () => (await page.request.get(`/api/deals/${toWin.id}`).then((r) => r.json())).stage)
    .toBe('Qualified')
  const reopened = await page.request.get(`/api/deals/${toWin.id}`).then((r) => r.json())
  expect(reopened).toMatchObject({ probability: 25, closed_on: null, expected_close_date: isoDay(30) })
})

test('when a move cannot be saved the card goes back and a message says so', async ({ page }) => {
  const deal = await newDeal(page, 'Unsaved move deal')
  await openBoard(page)
  const before = await fetchBoard(page)
  await page.route('**/api/deals/*/move', (route) => route.abort())

  await drag(page, card(page, deal.id), column(page, 'Negotiation').locator('.add'))
  await expect(message(page, "The move wasn't saved. Unsaved move deal is back where it was.")).toBeVisible()
  await expect(column(page, 'New').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible()
  expect((await shownIds(page, 'New'))[0]).toBe(deal.id)
  await expect(page.getByTestId('open-expected')).toHaveText(usd(before.open.expected_revenue))
  await expect(column(page, 'Negotiation').locator('.col-value')).toHaveText(usd(stageOf(before, 'Negotiation').value))
  await expect(undoButton(page)).toHaveCount(0)
})

test('cards move with the keyboard: Space, arrows, Space; Escape puts one back', async ({ page }) => {
  const deal = await newDeal(page, 'Keyboard test deal')
  await openBoard(page)
  const before = await shownIds(page, 'New')
  expect(before[0]).toBe(deal.id)

  // Down one place in its own column.
  await card(page, deal.id).focus()
  await key(page, 'Space')
  await key(page, 'ArrowDown')
  await key(page, 'Space')
  const moved = [before[1], deal.id, ...before.slice(2)]
  await expect.poll(() => shownIds(page, 'New')).toEqual(moved)
  await expect.poll(async () => stageOf(await fetchBoard(page), 'New').deals.map((d: any) => d.id)).toEqual(moved)

  // Escape: picked up, moved, and put back.
  await card(page, deal.id).focus()
  await key(page, 'Space')
  await key(page, 'ArrowRight')
  await key(page, 'Escape')
  await expect.poll(() => shownIds(page, 'New')).toEqual(moved)
  await expect(undoButton(page)).toHaveCount(0)

  // Across to the next column.
  await card(page, deal.id).focus()
  await key(page, 'Space')
  await key(page, 'ArrowRight')
  await key(page, 'Space')
  await expect(message(page, 'Keyboard test deal moved to Qualified')).toBeVisible()
  await expect(column(page, 'Qualified').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible()
  await expect
    .poll(async () => (await page.request.get(`/api/deals/${deal.id}`).then((r) => r.json())).stage)
    .toBe('Qualified')
})

test('clicking a card opens the deal, and so does Enter', async ({ page }) => {
  await openBoard(page)
  const board = await fetchBoard(page)
  const open = stageOf(board, 'Proposal').deals[0]
  await card(page, open.id).click()
  await expect(page).toHaveURL(new RegExp(`/deals/${open.id}$`))
  await expect(page.getByRole('heading', { level: 1, name: open.name })).toBeVisible()

  await page.goBack()
  const closed = stageOf(board, 'Lost').deals[0]
  await card(page, closed.id).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/deals/${closed.id}$`))
})

test('Add deal in a column sets the stage, and the new card goes to the top', async ({ page }) => {
  await openBoard(page)
  const before = await fetchBoard(page)
  const org = (await fetchList(page, 'organizations'))[0]

  await page.getByRole('button', { name: 'Add deal to Negotiation' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Stage' })).toHaveText(/Negotiation/)
  await expect(dialog(page).getByLabel('Probability of close')).toHaveValue('75')
  await dialog(page).getByLabel('Name').fill('Column add deal')
  await dialog(page).getByRole('combobox', { name: 'Organization' }).click()
  await page.getByRole('option', { name: org.name, exact: true }).click()
  await dialog(page).getByLabel('Value').fill('4000')
  await dialog(page).getByLabel('Expected close date').fill(isoDay(15))
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(column(page, 'Negotiation').locator('[data-deal-id]').first()).toContainText('Column add deal')
  await expect(column(page, 'Negotiation').locator('.col-value')).toHaveText(
    usd(stageOf(before, 'Negotiation').value + 4000),
  )
  await expect(page.getByTestId('open-value')).toHaveText(usd(before.open.value + 4000))

  // The Won box's button sets Won; the page button sets New.
  await page.getByRole('button', { name: 'Add deal to Won' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Stage' })).toHaveText(/Won/)
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Add deal', exact: true }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Stage' })).toHaveText(/New/)
})

test('the older-deals line opens the Deals table filtered to that stage', async ({ page }) => {
  await openBoard(page)
  const deals = await fetchList(page, 'deals')
  const lost = deals.filter((deal) => deal.stage === 'Lost').length
  await column(page, 'Lost')
    .getByRole('link', { name: /older deals?$/ })
    .click()
  await expect(page).toHaveURL(/\/deals\?filter=Lost$/)
  await expect(page.getByRole('status')).toHaveText(`${lost} of ${deals.length} deals`)
})

test.describe('on a 1280 px window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the board scrolls sideways and no column is narrower than 232 px', async ({ page }) => {
    await openBoard(page)
    const sizes = await page.locator('.board').evaluate((board) => ({
      scroll: board.scrollWidth,
      client: board.clientWidth,
      widths: [...board.children].map((child) => child.getBoundingClientRect().width),
    }))
    expect(sizes.scroll).toBeGreaterThan(sizes.client)
    for (const width of sizes.widths) expect(width).toBeGreaterThanOrEqual(232)
    await column(page, 'Lost').scrollIntoViewIfNeeded()
    await expect(column(page, 'Lost')).toBeInViewport()
    // The page itself doesn't scroll sideways: only the board does.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})

test('signing out takes the message and its Undo away, so the next person cannot press it', async ({ page }) => {
  const errors = watchConsole(page)
  const deal = await newDeal(page, 'Sign-out test deal')
  await openBoard(page)
  await drag(page, card(page, deal.id), column(page, 'Won'), 0.2)
  await expect(message(page, 'Sign-out test deal moved to Won')).toBeVisible()
  await expect(undoButton(page)).toBeVisible()

  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
  await expect(page.locator('.toast')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0)
  expect(errors).toEqual([])
})
