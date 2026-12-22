import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { getSession, signOut, start } from '../auth/session'
import type { Me } from '../auth/useMe'
import { saveTheme } from '../lib/theme'
import { UserMenu } from './UserMenu'

const DANA: Me = { name: 'Dana Okafor', email: 'dana@accountable.example' }
const NO_NAME: Me = { name: null, email: 'sam@accountable.example' }

const SIGN_IN = {
  kind: 'stand-in',
  people: [{ token: 'stand-in:dana', name: 'Dana Okafor', email: 'dana@accountable.example' }],
}

/** The backend: `GET /api/me` answers this person, and `GET /api/sign-in` the stand-in. */
function backend(me: Me) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(new Response(JSON.stringify(url === '/api/sign-in' ? SIGN_IN : me)))),
  )
}

/** The same backend, but `GET /api/me` answers what `me` gives: an error, or nothing yet. */
function backendWhere(me: () => Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => (url === '/api/sign-in' ? Promise.resolve(new Response(JSON.stringify(SIGN_IN))) : me())),
  )
}
const broken = () => Promise.resolve(new Response(JSON.stringify({ detail: 'The database is away.' }), { status: 500 }))
const never = () => new Promise<Response>(() => {})

function show() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <UserMenu />
    </QueryClientProvider>,
  )
  return queryClient
}
const button = () => screen.getByRole('button', { name: 'Menu' })
const menu = () => screen.getByRole('menu')
const themeRow = (name: string) => within(menu()).getByRole('menuitemradio', { name })
const signOutRow = () => within(menu()).getByRole('menuitem', { name: 'Sign out' })

const themeRows = () => within(menu()).getAllByRole('menuitemradio')

/** The theme rows that show the tick, by name. Each must also say it is the chosen one. */
function ticked() {
  const rows = themeRows().filter((row) => row.textContent.includes('✓'))
  for (const row of rows) expect(row).toHaveAttribute('aria-checked', 'true')
  return rows.map((row) => row.textContent.replace('✓', ''))
}

afterEach(async () => {
  await signOut()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  // A choice the browser refused to store is held for the visit. A stored one takes its place.
  saveTheme('system')
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

test('the button shows the initials, and the menu says who is signed in', async () => {
  backend(DANA)
  show()
  await screen.findByText('DO')
  expect(button()).toHaveTextContent('DO')
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()

  await userEvent.click(button())
  expect(menu()).toHaveTextContent('Signed in as')
  expect(menu()).toHaveTextContent('Dana Okafor')
})

test('a person with no name shows by email', async () => {
  backend(NO_NAME)
  show()
  await screen.findByText('SA')

  await userEvent.click(button())
  expect(menu()).toHaveTextContent('Signed in as')
  expect(menu()).toHaveTextContent('sam@accountable.example')
})

test('the menu has three theme rows, with the tick on System when nothing is stored', async () => {
  backend(DANA)
  show()
  await userEvent.click(button())
  expect(within(menu()).getByText('Theme')).toBeInTheDocument()
  expect(themeRows().map((row) => row.textContent.replace('✓', ''))).toEqual(['Light', 'Dark', 'System'])
  expect(ticked()).toEqual(['System'])
})

test('the tick is on the theme that was stored', async () => {
  localStorage.setItem('accountable-mode', 'dark')
  backend(DANA)
  show()
  await userEvent.click(button())
  expect(ticked()).toEqual(['Dark'])
})

test('choosing a theme saves it, changes the page and moves the tick', async () => {
  backend(DANA)
  show()
  await userEvent.click(button())
  await userEvent.click(themeRow('Dark'))
  expect(localStorage.getItem('accountable-mode')).toBe('dark')
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

  await userEvent.click(button())
  expect(ticked()).toEqual(['Dark'])
  await userEvent.click(themeRow('Light'))
  expect(localStorage.getItem('accountable-mode')).toBe('light')
  expect(document.documentElement).not.toHaveAttribute('data-theme')

  await userEvent.click(button())
  expect(ticked()).toEqual(['Light'])
  await userEvent.click(themeRow('System'))
  expect(localStorage.getItem('accountable-mode')).toBe('system')
})

test('"Sign out" signs out', async () => {
  backend(DANA)
  localStorage.setItem('accountable-sign-in', 'stand-in:dana')
  await start()
  expect(getSession().status).toBe('signed-in')
  show()

  await userEvent.click(button())
  await userEvent.click(signOutRow())
  expect(getSession().status).toBe('signed-out')
  expect(localStorage.getItem('accountable-sign-in')).toBeNull()
})

test('Enter opens it, the arrow keys move through it, Escape closes it', async () => {
  backend(DANA)
  show()
  await userEvent.tab()
  expect(button()).toHaveFocus()

  await userEvent.keyboard('{Enter}')
  expect(themeRow('Light')).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}')
  expect(themeRow('Dark')).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  expect(signOutRow()).toHaveFocus()
  await userEvent.keyboard('{ArrowUp}')
  expect(themeRow('System')).toHaveFocus()

  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(button()).toHaveFocus()
})

test('Space opens it, and Enter on a row chooses it', async () => {
  backend(DANA)
  show()
  await userEvent.tab()
  await userEvent.keyboard(' ')
  expect(themeRow('Light')).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(localStorage.getItem('accountable-mode')).toBe('dark')
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
})

test('the menu is described by who is signed in, and its theme rows are a group named Theme', async () => {
  backend(DANA)
  show()
  await screen.findByText('DO')
  await userEvent.click(button())
  expect(menu()).toHaveAccessibleDescription('Signed in as Dana Okafor')
  const group = within(menu()).getByRole('group', { name: 'Theme' })
  expect(within(group).getAllByRole('menuitemradio')).toHaveLength(3)
})

test("while the person's details are on their way, the button is empty and the menu still works", async () => {
  backendWhere(never)
  localStorage.setItem('accountable-sign-in', 'stand-in:dana')
  await start()
  show()
  expect(button()).toHaveTextContent(/^$/)

  await userEvent.click(button())
  expect(menu()).toHaveTextContent('Loading your details…')
  expect(menu()).not.toHaveTextContent('Signed in as')
  await userEvent.click(themeRow('Dark'))
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

  await userEvent.click(button())
  await userEvent.click(signOutRow())
  expect(getSession().status).toBe('signed-out')
})

test("when the person's details can't be loaded, the menu says so and still works", async () => {
  backendWhere(broken)
  localStorage.setItem('accountable-sign-in', 'stand-in:dana')
  await start()
  show()
  // A plain figure of a person stands in for the initials. It is decoration, with no role or name
  // to find it by.
  await waitFor(() => expect(button().querySelector('svg')).toBeInTheDocument())
  expect(button()).toHaveTextContent(/^$/)

  await userEvent.click(button())
  expect(menu()).toHaveTextContent("Couldn't load your details.")
  expect(menu()).toHaveAccessibleDescription("Couldn't load your details.")
  expect(menu()).not.toHaveTextContent('Signed in as')
  await userEvent.click(themeRow('Dark'))
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

  await userEvent.click(button())
  expect(ticked()).toEqual(['Dark'])
  await userEvent.click(signOutRow())
  expect(getSession().status).toBe('signed-out')
})

test("when a later fetch of the person's details fails, the button and the menu keep what they had", async () => {
  backend(DANA)
  const queryClient = show()
  await screen.findByText('DO')

  backendWhere(broken)
  await queryClient.refetchQueries()
  expect(
    queryClient
      .getQueryCache()
      .getAll()
      .map((query) => query.state.status),
  ).toEqual(['error'])
  expect(button()).toHaveTextContent('DO')
  expect(button().querySelector('svg')).not.toBeInTheDocument()

  await userEvent.click(button())
  expect(menu()).toHaveTextContent('Signed in as')
  expect(menu()).toHaveTextContent('Dana Okafor')
  expect(menu()).not.toHaveTextContent("Couldn't load your details.")
})

test('with local storage blocked, the tick still moves to the theme that was chosen', async () => {
  backend(DANA)
  show()
  const refuse = () => {
    throw new Error('blocked')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)

  await userEvent.click(button())
  await userEvent.click(themeRow('Dark'))
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  await userEvent.click(button())
  expect(ticked()).toEqual(['Dark'])

  // And on a menu made afresh, as after signing out and in again.
  cleanup()
  show()
  await userEvent.click(button())
  expect(ticked()).toEqual(['Dark'])
})
