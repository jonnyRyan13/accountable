import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SignIn } from './SignIn'
import { currentToken, getSession, signOut, start } from './session'

// Supabase's library is outside the system, so it is replaced. The session itself is real.
const supabase = vi.hoisted(() => {
  const auth = {
    getSession: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChange: vi.fn(),
  }
  return { auth, createClient: vi.fn(() => ({ auth })) }
})
vi.mock('@supabase/supabase-js', () => ({ createClient: supabase.createClient }))

const PEOPLE = [
  { token: 'stand-in:dana', name: 'Dana Okafor', email: 'dana@accountable.example' },
  { token: 'stand-in:sam', name: 'Sam Rivera', email: 'sam@accountable.example' },
]

/** Starts the session the way the backend's answer says, then shows the screen. */
async function show(way: 'stand-in' | 'supabase') {
  const answer =
    way === 'stand-in'
      ? { kind: 'stand-in', people: PEOPLE }
      : { kind: 'supabase', url: 'https://project.supabase.example', publishable_key: 'publishable-key' }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(answer)))),
  )
  await start()
  render(<SignIn people={way === 'stand-in' ? PEOPLE : null} />)
}

beforeEach(() => {
  supabase.auth.getSession.mockReset().mockResolvedValue({ data: { session: null }, error: null })
  supabase.auth.signInWithPassword.mockReset()
  supabase.auth.signOut.mockReset().mockResolvedValue({ error: null })
})

afterEach(async () => {
  await signOut()
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('the screen carries the name, the tagline and the heading', async () => {
  await show('supabase')
  expect(screen.getByText('Accountable')).toBeInTheDocument()
  expect(screen.getByText('Know where every deal stands')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})

test('with the stand-in, there is one button per person and no password field', async () => {
  await show('stand-in')
  expect(screen.getByRole('button', { name: 'Sign in as Dana Okafor' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sign in as Sam Rivera' })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(2)
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
})

test("a stand-in person's button signs them in", async () => {
  await show('stand-in')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in as Sam Rivera' }))
  expect(getSession().status).toBe('signed-in')
  expect(currentToken()).toBe('stand-in:sam')
})

test('without the stand-in, there are the two fields, the button and the forgotten-password line', async () => {
  await show('supabase')
  expect(screen.getByLabelText('Email')).toBeInTheDocument()
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.getByText('Forgotten your password? Ask whoever added you.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Sign in as/ })).not.toBeInTheDocument()
})

test('an empty field is reported beside it, and nothing is sent', async () => {
  await show('supabase')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email.')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
  expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled()

  await userEvent.type(screen.getByLabelText('Email'), 'dana@accountable.example')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(screen.getByLabelText('Email')).not.toHaveAccessibleDescription()
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
  expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled()
})

test('a right email and password signs in', async () => {
  supabase.auth.signInWithPassword.mockResolvedValue({
    data: { session: { access_token: 'fresh-token' } },
    error: null,
  })
  await show('supabase')
  await userEvent.type(screen.getByLabelText('Email'), 'dana@accountable.example')
  await userEvent.type(screen.getByLabelText('Password'), 'password12{Enter}')
  expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
    email: 'dana@accountable.example',
    password: 'password12',
  })
  expect(getSession().status).toBe('signed-in')
})

test('a refused sign-in reads "Email or password is wrong."', async () => {
  supabase.auth.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: { name: 'AuthApiError', status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' },
  })
  await show('supabase')
  await userEvent.type(screen.getByLabelText('Email'), 'dana@accountable.example')
  await userEvent.type(screen.getByLabelText('Password'), 'nope')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/^Email or password is wrong\.$/)
})

test('an unreachable sign-in service reads the message in AUTH-3', async () => {
  supabase.auth.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' },
  })
  await show('supabase')
  await userEvent.type(screen.getByLabelText('Email'), 'dana@accountable.example')
  await userEvent.type(screen.getByLabelText('Password'), 'password12')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /^Accountable can't reach the sign-in service\. Check your connection, then try again\.$/,
  )
})
