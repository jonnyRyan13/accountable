import { expect, test, type Page } from '@playwright/test'
import { createViaApi, fetchList, isoDay, usd, watchConsole } from './helpers'

async function fetchDashboard(page: Page) {
  const response = await page.request.get('/api/dashboard')
  expect(response.ok()).toBeTruthy()
  return response.json()
}

async function openDashboard(page: Page) {
  await page.goto('/')
  await expect(page.getByTestId('revenue-won')).toBeVisible()
}

const figure = (page: Page, id: string) => page.getByTestId(id).locator('.kpi-value')
const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Sections' })

async function newDeal(page: Page, name: string, value: number) {
  const org = (await fetchList(page, 'organizations'))[0]
  return createViaApi(page, 'deals', { name, organization_id: org.id, value, expected_close_date: isoDay(30) })
}

test('the dashboard shows the four figures, both charts, the funnel and the two lists', async ({ page }) => {
  const errors = watchConsole(page)
  await openDashboard(page)
  const data = await fetchDashboard(page)

  await expect(figure(page, 'revenue-won')).toHaveText(usd(data.figures.revenue_won))
  await expect(figure(page, 'deals-won')).toHaveText(String(data.figures.deals_won))
  await expect(figure(page, 'open-pipeline')).toHaveText(usd(data.figures.open_value))
  await expect(figure(page, 'expected-revenue')).toHaveText(usd(data.figures.expected_revenue))
  await expect(page.getByTestId('open-pipeline')).toContainText(`${data.figures.open_count} open deals`)
  // The two "this month" figures say how they compare with last month.
  await expect(page.getByTestId('revenue-won').locator('.kpi-note')).toHaveText(/^(Up|Down|Same)/)
  await expect(page.getByTestId('deals-won').locator('.kpi-note')).toHaveText(/^(Up|Down|Same)/)

  // Charts: a sentence for screen readers, six months on the axis, a dot or a pair of bars for each.
  const revenue = page.getByTestId('revenue-chart')
  await expect(revenue).toHaveAttribute(
    'aria-label',
    /^Line chart of revenue won each month from \w+ to \w+ \d{4}\. \w+ was highest at USD [\d,]+\.$/,
  )
  await expect(revenue.locator('.recharts-xAxis .recharts-cartesian-axis-tick')).toHaveCount(6)
  await expect(revenue.locator('.recharts-area-dot')).toHaveCount(6)
  // The money axis names its currency.
  await expect(revenue.locator('text', { hasText: /^USD 0$/ })).toHaveCount(1)
  const best = Math.max(...data.months.map((month: any) => month.revenue_won))
  await expect(revenue.locator('.chart-peak')).toHaveText(usd(best))
  const wonLost = page.getByTestId('won-lost-chart')
  await expect(wonLost).toHaveAttribute('aria-label', /^Bar chart of deals won and lost each month/)
  await expect(wonLost.locator('.recharts-xAxis .recharts-cartesian-axis-tick')).toHaveCount(6)
  const bars =
    data.months.filter((m: any) => m.deals_won > 0).length + data.months.filter((m: any) => m.deals_lost > 0).length
  await expect(wonLost.locator('.recharts-bar-rectangle path')).toHaveCount(bars)

  // The funnel: five bands, New to Won, with the names and values beside them and the share won below.
  const funnel = page.getByTestId('funnel')
  await expect(funnel.locator('polygon')).toHaveCount(5)
  await expect(funnel.locator('.stage-name')).toHaveText(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won'])
  await expect(funnel).toContainText(`${data.win_share}% of the value that enters the pipeline is won.`)
  const widths = await funnel
    .locator('polygon')
    .evaluateAll((bands) => bands.map((band) => band.getBoundingClientRect().width))
  expect(widths).toEqual([...widths].sort((a, b) => b - a))

  // Follow-ups, overdue first, and the latest six entries.
  const followUps = page.getByTestId('follow-ups')
  await expect(followUps).toContainText(`${data.follow_ups.overdue} overdue`)
  await expect(followUps).toContainText(`${data.follow_ups.coming_up} coming up`)
  await expect(followUps.locator('li')).toHaveCount(data.follow_ups.items.length)
  await expect(followUps.locator('li .item-title')).toHaveText(
    data.follow_ups.items.map((item: any) => item.description),
  )
  await expect(followUps.locator('li .when.late')).toHaveCount(data.follow_ups.overdue)
  await expect(page.getByTestId('recent').locator('li')).toHaveCount(6)
  await expect(page.getByTestId('recent').locator('li a')).toHaveCount(6)
  expect(errors).toEqual([])
})

test('the open pipeline figure opens the pipeline, and the two pages agree', async ({ page }) => {
  await openDashboard(page)
  const openValue = await figure(page, 'open-pipeline').innerText()
  const expected = await figure(page, 'expected-revenue').innerText()
  await page.getByTestId('open-pipeline').click()
  await expect(page).toHaveURL(/\/pipeline$/)
  await expect(page.getByTestId('open-value')).toHaveText(openValue)
  await expect(page.getByTestId('open-expected')).toHaveText(expected)
})

test('a chart shows the exact figure when a month is pointed at', async ({ page }) => {
  await openDashboard(page)
  const data = await fetchDashboard(page)
  const last = data.months[5]
  const dot = page.getByTestId('revenue-chart').locator('.recharts-area-dot').last()
  const box = (await dot.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 30)
  await expect(page.getByTestId('revenue-chart').locator('.chart-tip')).toContainText(`${usd(last.revenue_won)} won`)

  const chart = (await page.getByTestId('won-lost-chart').locator('.recharts-surface').first().boundingBox())!
  await page.mouse.move(chart.x + chart.width - 40, chart.y + chart.height / 2)
  const tip = page.getByTestId('won-lost-chart').locator('.chart-tip')
  await expect(tip).toContainText(`${last.deals_won} won`)
  await expect(tip).toContainText(`${last.deals_lost} lost`)
})

test('winning a deal raises revenue won and deals won, without a reload', async ({ page }) => {
  const deal = await newDeal(page, 'Dashboard win deal', 31000)
  await openDashboard(page)
  const before = await fetchDashboard(page)
  await expect(figure(page, 'revenue-won')).toHaveText(usd(before.figures.revenue_won))

  // Leave the dashboard, win the deal, and come back by the sidebar: the figures are worked out again.
  await sidebar(page).getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  const moved = await page.request.post(`/api/deals/${deal.id}/move`, { data: { stage: 'Won', index: 0 } })
  expect(moved.ok()).toBeTruthy()
  await sidebar(page).getByRole('link', { name: 'Dashboard' }).click()

  await expect(figure(page, 'revenue-won')).toHaveText(usd(before.figures.revenue_won + 31000))
  await expect(figure(page, 'deals-won')).toHaveText(String(before.figures.deals_won + 1))
  await expect(figure(page, 'open-pipeline')).toHaveText(usd(before.figures.open_value - 31000))
  await expect(page.getByTestId('open-pipeline')).toContainText(`${before.figures.open_count - 1} open deals`)
  // It is the newest thing that happened.
  const first = page.getByTestId('recent').locator('li').first()
  await expect(first).toContainText('Moved from New to Won')
  await expect(first.getByRole('link', { name: 'Dashboard win deal' })).toHaveAttribute('href', `/deals/${deal.id}`)
})

test('a new follow-up appears, and ticking Done removes it', async ({ page }) => {
  const errors = watchConsole(page)
  const deal = await newDeal(page, 'Dashboard follow-up deal', 1000)
  const contact = (await fetchList(page, 'contacts'))[0]
  await createViaApi(page, 'activities', {
    type: 'Call',
    description: 'Ring about the dashboard test',
    deal_id: deal.id,
    follow_up_date: isoDay(-400),
  })
  await createViaApi(page, 'activities', {
    type: 'Note',
    description: 'Dashboard test, due today',
    contact_id: contact.id,
    follow_up_date: isoDay(0),
  })
  await createViaApi(page, 'activities', {
    type: 'Note',
    description: 'Dashboard test, too far ahead',
    contact_id: contact.id,
    follow_up_date: isoDay(8),
  })
  await openDashboard(page)
  const before = await fetchDashboard(page)
  const followUps = page.getByTestId('follow-ups')

  // The oldest overdue one is first; today's is coming up; one more than a week ahead isn't listed.
  const overdue = followUps.locator('li').first()
  await expect(overdue).toContainText('Ring about the dashboard test')
  await expect(overdue.getByRole('link', { name: 'Dashboard follow-up deal' })).toHaveAttribute(
    'href',
    `/deals/${deal.id}`,
  )
  await expect(overdue.locator('.when.late')).toBeVisible()
  const today = followUps.locator('li').filter({ hasText: 'Dashboard test, due today' })
  await expect(today.locator('.when')).toHaveText('Today')
  await expect(today.locator('.when.late')).toHaveCount(0)
  await expect(today.getByRole('link', { name: contact.name })).toHaveAttribute('href', `/contacts/${contact.id}`)
  await expect(followUps).not.toContainText('Dashboard test, too far ahead')
  await expect(followUps).toContainText(`${before.follow_ups.overdue} overdue`)

  await followUps.getByRole('checkbox', { name: 'Done: Ring about the dashboard test' }).click()
  await expect(followUps).not.toContainText('Ring about the dashboard test')
  await expect(followUps).toContainText(`${before.follow_ups.overdue - 1} overdue`)
  await expect(followUps.locator('li')).toHaveCount(before.follow_ups.items.length - 1)
  await page.reload()
  await expect(page.getByTestId('follow-ups')).toBeVisible()
  await expect(page.getByTestId('follow-ups')).not.toContainText('Ring about the dashboard test')

  // It is still in the deal's timeline, ticked.
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('checkbox', { name: 'Done: Ring about the dashboard test' })).toBeChecked()
  expect(errors).toEqual([])
})

test('a long list of follow-ups scrolls inside its panel', async ({ page }) => {
  const contact = (await fetchList(page, 'contacts'))[0]
  for (let index = 0; index < 8; index++) {
    await createViaApi(page, 'activities', {
      type: 'Note',
      description: `Scroll test ${index}`,
      contact_id: contact.id,
      follow_up_date: isoDay(3),
    })
  }
  await openDashboard(page)
  const list = page.getByTestId('follow-ups').locator('ul')
  const sizes = await list.evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight }))
  expect(sizes.scroll).toBeGreaterThan(sizes.client)
  await list.locator('li').last().scrollIntoViewIfNeeded()
  await expect(list.locator('li').last()).toBeInViewport()
})

test.describe('on a 1280 px window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the dashboard holds together', async ({ page }) => {
    await openDashboard(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    // Four figures in one row, none cut off.
    const tops = await page
      .locator('.kpis > *')
      .evaluateAll((panels) => panels.map((panel) => Math.round(panel.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
    const cut = await page
      .locator('.kpi-value')
      .evaluateAll((values) => values.filter((value) => value.scrollWidth > value.clientWidth).length)
    expect(cut).toBe(0)
    // The bottom row is 50 / 25 / 25.
    const widths = await page
      .locator('.bottom > *')
      .evaluateAll((panels) => panels.map((panel) => panel.getBoundingClientRect().width))
    expect(widths[0] / widths[1]).toBeGreaterThan(1.9)
    expect(Math.abs(widths[1] - widths[2])).toBeLessThan(2)
  })
})
