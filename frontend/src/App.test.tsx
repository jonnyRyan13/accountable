import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'
import { signOut } from './auth/session'

const SIGN_IN = {
  kind: 'stand-in',
  people: [
    { token: 'stand-in:dana', name: 'Dana Okafor', email: 'dana@accountable.example' },
    { token: 'stand-in:sam', name: 'Sam Rivera', email: 'sam@accountable.example' },
  ],
}

const NORTHWIND = {
  id: 5,
  name: 'Northwind Traders',
  website: null,
  industry: 'Retail',
  notes: null,
  created_at: '2026-12-07T09:00:00',
  contact_count: 3,
  open_deal_count: 2,
  open_value: 48000,
}

/** The backend: `GET /api/sign-in` is open, and `organizations` answers the list of organizations. */
function backend(organizations: () => Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url === '/api/sign-in' ? Promise.resolve(new Response(JSON.stringify(SIGN_IN))) : organizations(),
    ),
  )
}

function open(address: string) {
  window.history.pushState({}, '', address)
  render(<App />)
}

afterEach(async () => {
  await signOut()
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('signed out, the app shows the sign-in screen and no sidebar', async () => {
  backend(() => Promise.resolve(new Response('[]')))
  open('/organizations')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.getByText('Accountable')).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Organizations' })).not.toBeInTheDocument()
})

test('after signing in, the app opens the address that was asked for', async () => {
  backend(() => Promise.resolve(new Response(JSON.stringify([NORTHWIND]))))
  open('/organizations')
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Dana Okafor' }))
  expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  expect(await screen.findByText('Northwind Traders')).toBeInTheDocument()
  expect(window.location.pathname).toBe('/organizations')
})

test('signing out clears the saved data, so the next person never sees it', async () => {
  let answer = () => Promise.resolve(new Response(JSON.stringify([NORTHWIND])))
  backend(() => answer())
  open('/organizations')
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Dana Okafor' }))
  expect(await screen.findByText('Northwind Traders')).toBeInTheDocument()

  await act(() => signOut())
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()

  // The backend is slow for Sam, so anything on screen could only be what was saved for Dana.
  answer = () => new Promise<Response>(() => {})
  await userEvent.click(screen.getByRole('button', { name: 'Sign in as Sam Rivera' }))
  expect(screen.getByRole('heading', { name: 'Organizations' })).toBeInTheDocument()
  expect(screen.queryByText('Northwind Traders')).not.toBeInTheDocument()
})

test('the place for messages goes when the person signs out, so no "Undo" is left for the next one', async () => {
  backend(() => Promise.resolve(new Response(JSON.stringify([NORTHWIND]))))
  open('/organizations')
  // Radix Toast's own name for the corner of the screen its messages show in.
  const messages = () => screen.queryByRole('region', { name: /^Notifications/ })
  await screen.findByRole('heading', { name: 'Sign in' })
  expect(messages()).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Sign in as Dana Okafor' }))
  expect(messages()).toBeInTheDocument()

  await act(() => signOut())
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(messages()).not.toBeInTheDocument()
})
