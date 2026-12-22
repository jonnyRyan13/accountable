import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { api } from '../api/client'
import { AuthGate } from './AuthGate'
import { currentToken, signOut } from './session'

const SIGN_IN = {
  kind: 'stand-in',
  people: [
    { token: 'stand-in:dana', name: 'Dana Okafor', email: 'dana@accountable.example' },
    { token: 'stand-in:sam', name: 'Sam Rivera', email: 'sam@accountable.example' },
  ],
}

type Answer = { status: number; body: unknown }

/** The backend: `GET /api/sign-in` is open, and every other route gets whatever `others` says. */
function backend(others: () => Answer = () => ({ status: 200, body: [] })) {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
    const { status, body } = url === '/api/sign-in' ? { status: 200, body: SIGN_IN } : others()
    return Promise.resolve(new Response(JSON.stringify(body), { status }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function Address() {
  return <p>You are at {useLocation().pathname}</p>
}

/** A stand-in for the app: one page that says its address, behind the gate. */
function showAt(address: string) {
  render(
    <MemoryRouter initialEntries={[address]}>
      <AuthGate>
        <Routes>
          <Route path="*" element={<Address />} />
        </Routes>
      </AuthGate>
    </MemoryRouter>,
  )
}

afterEach(async () => {
  await signOut()
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('signed out, the gate shows the sign-in screen and none of the app', async () => {
  backend()
  showAt('/deals/31')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.queryByText(/You are at/)).not.toBeInTheDocument()
})

test('nothing of the app shows while the gate is still finding out', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => {})),
  )
  showAt('/deals/31')
  expect(screen.queryByText(/You are at/)).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()
})

test('after signing in, it shows the app at the same address', async () => {
  backend()
  showAt('/deals/31')
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Dana Okafor' }))
  expect(screen.getByText('You are at /deals/31')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()
})

test('someone already signed in goes straight to the app', async () => {
  localStorage.setItem('accountable-sign-in', 'stand-in:sam')
  backend()
  showAt('/pipeline')
  expect(await screen.findByText('You are at /pipeline')).toBeInTheDocument()
})

test('every request carries the token', async () => {
  const fetchMock = backend()
  showAt('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Dana Okafor' }))
  await api.get('/deals')
  await api.post('/deals', { name: 'Northwind renewal' })
  const sent = fetchMock.mock.calls
    .filter(([url]) => url === '/api/deals')
    .map(([, init]) => new Headers(init?.headers))
  expect(sent.map((headers) => headers.get('Authorization'))).toEqual(['Bearer stand-in:dana', 'Bearer stand-in:dana'])
  expect(sent[1].get('Content-Type')).toBe('application/json')
})

test('a 401 from the API shows the sign-in screen again, at the same address', async () => {
  let status = 200
  backend(() => (status === 200 ? { status, body: [] } : { status, body: { detail: 'Sign in to carry on.' } }))
  showAt('/deals/31')
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Dana Okafor' }))
  expect(screen.getByText('You are at /deals/31')).toBeInTheDocument()

  status = 401
  await expect(api.get('/deals')).rejects.toThrow('Sign in to carry on.')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.queryByText(/You are at/)).not.toBeInTheDocument()
  expect(currentToken()).toBeNull()

  status = 200
  await userEvent.click(screen.getByRole('button', { name: 'Sign in as Dana Okafor' }))
  expect(screen.getByText('You are at /deals/31')).toBeInTheDocument()
})

test('when the backend cannot say how to sign in, it says so and can try again', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
  )
  showAt('/')
  expect(await screen.findByRole('alert')).toHaveTextContent("Accountable can't reach its backend.")
  expect(screen.queryByText(/You are at/)).not.toBeInTheDocument()

  backend()
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})
