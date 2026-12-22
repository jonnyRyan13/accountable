import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// Supabase's library is outside the system, so it is replaced. The session and the client are real.
const supabase = vi.hoisted(() => {
  const auth = {
    getSession: vi.fn(),
    refreshSession: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChange: vi.fn(),
  }
  return { auth, createClient: vi.fn(() => ({ auth })) }
})
vi.mock('@supabase/supabase-js', () => ({ createClient: supabase.createClient }))

const STAND_IN = {
  kind: 'stand-in',
  people: [{ token: 'stand-in:dana', name: 'Dana Okafor', email: 'dana@accountable.example' }],
}
const SUPABASE = { kind: 'supabase', url: 'https://project.supabase.example', publishable_key: 'publishable-key' }
const REFUSED = { status: 401, body: { detail: 'Sign in to carry on.' } }

type Answer = { status: number; body: unknown }

/** The backend: says how to sign in, and answers every other request by the token it was sent. */
function backend(way: unknown, answer: (token: string | null) => Answer) {
  const tokensSent: (string | null)[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/sign-in') return Promise.resolve(new Response(JSON.stringify(way)))
      const token = new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '') ?? null
      tokensSent.push(token)
      const { status, body } = answer(token)
      return Promise.resolve(new Response(JSON.stringify(body), { status }))
    }),
  )
  return tokensSent
}

function refreshGives(token: string | null) {
  supabase.auth.refreshSession.mockResolvedValue(
    token
      ? { data: { session: { access_token: token } }, error: null }
      : { data: { session: null }, error: { name: 'AuthApiError', status: 400, code: 'refresh_token_not_found' } },
  )
}

// A fresh copy of the session and the client for each test, as a fresh page load would have.
let session: typeof import('../auth/session')
let api: (typeof import('./client'))['api']

beforeEach(async () => {
  vi.resetModules()
  session = await import('../auth/session')
  api = (await import('./client')).api
  supabase.auth.getSession
    .mockReset()
    .mockResolvedValue({ data: { session: { access_token: 'old-token' } }, error: null })
  supabase.auth.refreshSession.mockReset()
  supabase.auth.signOut.mockReset().mockResolvedValue({ error: null })
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('a 401 with Supabase refreshes the sign-in once and asks again with the new token', async () => {
  const tokensSent = backend(SUPABASE, (token) =>
    token === 'new-token' ? { status: 200, body: [{ id: 31 }] } : REFUSED,
  )
  refreshGives('new-token')
  await session.start()

  await expect(api.get('/deals')).resolves.toEqual([{ id: 31 }])

  expect(tokensSent).toEqual(['old-token', 'new-token'])
  expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1)
  expect(session.getSession()).toEqual({ status: 'signed-in' })
  expect(session.currentToken()).toBe('new-token')
})

test('when Supabase gives no new token, the person is signed out and the request is not sent again', async () => {
  const tokensSent = backend(SUPABASE, () => REFUSED)
  refreshGives(null)
  await session.start()

  await expect(api.get('/deals')).rejects.toThrow('Sign in to carry on.')

  expect(tokensSent).toEqual(['old-token'])
  expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1)
  expect(session.getSession()).toEqual({ status: 'signed-out', people: null })
  expect(session.currentToken()).toBeNull()
})

test('when Supabase cannot be reached for a new token, the person is signed out', async () => {
  backend(SUPABASE, () => REFUSED)
  supabase.auth.refreshSession.mockRejectedValue(new TypeError('Failed to fetch'))
  await session.start()

  await expect(api.get('/deals')).rejects.toThrow('Sign in to carry on.')

  expect(session.getSession().status).toBe('signed-out')
})

test('a second 401, after the refresh, signs the person out: one refresh and one more try, no more', async () => {
  const tokensSent = backend(SUPABASE, () => REFUSED)
  refreshGives('new-token')
  await session.start()

  await expect(api.post('/deals', { name: 'Northwind renewal' })).rejects.toThrow('Sign in to carry on.')

  expect(tokensSent).toEqual(['old-token', 'new-token'])
  expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1)
  expect(session.getSession().status).toBe('signed-out')
  expect(session.currentToken()).toBeNull()
})

test('two requests refused at the same moment share one refresh, and both go through', async () => {
  const tokensSent = backend(SUPABASE, (token) => (token === 'new-token' ? { status: 200, body: [] } : REFUSED))
  refreshGives('new-token')
  await session.start()

  await expect(Promise.all([api.get('/deals'), api.get('/contacts')])).resolves.toEqual([[], []])

  expect(tokensSent).toEqual(['old-token', 'old-token', 'new-token', 'new-token'])
  expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1)
  expect(session.getSession().status).toBe('signed-in')
})

test('a 401 with the stand-in signs the person out at once', async () => {
  const tokensSent = backend(STAND_IN, () => REFUSED)
  await session.start()
  session.signInAs(STAND_IN.people[0])

  await expect(api.get('/deals')).rejects.toThrow('Sign in to carry on.')

  expect(tokensSent).toEqual(['stand-in:dana'])
  expect(supabase.createClient).not.toHaveBeenCalled()
  expect(session.getSession()).toEqual({ status: 'signed-out', people: STAND_IN.people })
})
