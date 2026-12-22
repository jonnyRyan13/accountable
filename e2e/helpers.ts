import { expect, type Locator, type Page } from '@playwright/test'

/** Collects console errors and page errors, so a test can check there were none. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** The stand-in's two people (AUTH-9), and the token each one's requests carry. */
const TOKENS = { Dana: 'stand-in:dana', Sam: 'stand-in:sam' } as const
const FULL_NAMES = { Dana: 'Dana Okafor', Sam: 'Sam Rivera' } as const
export type PersonName = keyof typeof TOKENS

/**
 * For `test.use(signedOut)`: the tests in that file or group start with nobody signed in.
 * It takes away both things playwright.config.ts gives every other test: Dana's saved sign-in,
 * and Dana's token on every request. The browser puts that token on the app's own requests too,
 * over the app's own, so a test that signs in as Sam must start signed out.
 */
export const signedOut = {
  storageState: { cookies: [], origins: [] },
  extraHTTPHeaders: {},
}

/** Sign in on the sign-in screen, as a person would. The test must have started signed out. */
export async function signInAs(page: Page, name: PersonName) {
  await page.getByRole('button', { name: `Sign in as ${FULL_NAMES[name]}`, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toHaveCount(0)
}

/** The header for a signed-out test's own request to the API, made as this person. */
export function tokenOf(name: PersonName): { Authorization: string } {
  return { Authorization: `Bearer ${TOKENS[name]}` }
}

/** The open form or confirm dialog. */
export function dialog(page: Page): Locator {
  return page.getByRole('dialog').or(page.getByRole('alertdialog'))
}

/** Pick an option in one of the open dialog's drop-downs. */
export async function choose(page: Page, label: string, option: string) {
  await dialog(page).getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** The table row that holds this text. */
export function row(page: Page, text: string): Locator {
  return page.getByRole('row').filter({ hasText: text })
}

/** The text of the first cell of every body row on screen. */
export async function firstColumn(page: Page): Promise<string[]> {
  const cells = page.locator('table.table tbody tr td:first-child')
  await cells.first().waitFor()
  return (await cells.allTextContents()).map((text) => text.trim())
}

export async function search(page: Page, text: string) {
  await page.getByRole('searchbox').fill(text)
}

/** Read a list straight from the API, to compare with what the page shows. */
export async function fetchList<T = any>(page: Page, kind: string): Promise<T[]> {
  const response = await page.request.get(`/api/${kind}`)
  expect(response.ok()).toBeTruthy()
  return response.json()
}

export async function createViaApi<T = any>(page: Page, kind: string, body: object): Promise<T> {
  const response = await page.request.post(`/api/${kind}`, { data: body })
  expect(response.ok(), await response.text()).toBeTruthy()
  return response.json()
}

/** A date some days from today, as the API wants it: 2026-12-07. */
export function isoDay(offset = 0): string {
  const day = new Date()
  day.setDate(day.getDate() + offset)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** A date as the app shows it: 7 Dec 2026. */
export function shownDay(offset = 0): string {
  const day = new Date()
  day.setDate(day.getDate() + offset)
  return `${day.getDate()} ${MONTHS[day.getMonth()]} ${day.getFullYear()}`
}

export function usd(value: number): string {
  return `USD ${value.toLocaleString('en-US')}`
}
