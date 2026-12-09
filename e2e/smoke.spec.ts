import { expect, test } from '@playwright/test'
import { watchConsole } from './helpers'

test('the app opens on the dashboard and every sidebar link works, with a clean console', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expect(page.getByText('Accountable', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  // The sample data is there: money won, open deals, a funnel and things to follow up.
  await expect(page.getByTestId('revenue-won').locator('.kpi-value')).toHaveText(/^USD [1-9][\d,]*$/)
  await expect(page.getByTestId('open-pipeline')).toContainText(/[1-9]\d* open deals/)
  await expect(page.getByTestId('funnel').locator('polygon')).toHaveCount(5)
  await expect(page.getByTestId('recent').locator('li')).toHaveCount(6)

  const sections = [
    ['Organizations', '/organizations'],
    ['Contacts', '/contacts'],
    ['Deals', '/deals'],
    ['Pipeline', '/pipeline'],
    ['Dashboard', '/'],
  ]
  const nav = page.getByRole('navigation', { name: 'Sections' })
  for (const [name, path] of sections) {
    await nav.getByRole('link', { name }).click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(nav.getByRole('link', { name })).toHaveClass(/current/)
    await expect(nav.locator('a.current')).toHaveCount(1)
  }
  expect(errors).toEqual([])
})

test('refresh, back and forward keep the screen', async ({ page }) => {
  await page.goto('/contacts')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Organizations' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible()
})
