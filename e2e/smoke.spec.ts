import { expect, test } from '@playwright/test'
import { watchConsole } from './helpers'

test('the app opens on the dashboard and every sidebar link works, with a clean console', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expect(page.getByText('Accountable', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()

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
