import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// Supabase's library is outside the system, so it is replaced. Everything else here is real.
const supabase = vi.hoisted(() => {
  type Told = (event: string, session: { access_token: string } | null) => void
  const state: { told: Told | null } = { told: null }
  const auth = {
    getSession: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChange: vi.fn((told: Told) => {
      state.told = told
    }),
  }
  return { auth, state, createClient: vi.fn(() => ({ auth })) }
})
vi.mock('@supabase/supabase-js', () => ({ createClient: supabase.createClient }))

const STAND_IN = {
  kind: 'stand-in',
  people: [
    { token: 'stand-in:dana', name: 'Dana Okafor', email: 'dana@accountable.example' },
    { token: 'stand-in:sam', name: 'Sam Rivera', email: 'sam@accountable.example' },
  ],
}
const SUPABASE = { kind: 'supabase', url: 'https://project.supabase.example', publishable_key: 'publishable-key' }

function backendSays(body: unknown, status = 200) {
  const fetchMock = vi.fn((_url: string) => Promise.resolve(new Response(JSON.stringify(body), { status })))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// A fresh copy of the session for each test, as a fresh page load would have.
let session: typeof import('./session')

beforeEach(async () => {
  vi.resetModules()
  session = await import('./session')
  supabase.createClient.mockClear()
  supabase.auth.getSession.mockReset().mockResolvedValue({ data: { session: null }, error: null })
  supabase.auth.signInWithPassword.mockReset()
  supabase.auth.signOut.mockReset().mockResolvedValue({ error: null })
  supabase.state.told = null
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

// ---- The stand-in ----------------------------------------------------------------------------

test('before it has asked the backend, the session is loading', () => {
  expect(session.getSession()).toEqual({ status: 'loading' })
})

test('with the stand-in and nobody signed in, it is signed out and offers the two people', async () => {
  const fetchMock = backendSays(STAND_IN)
  await session.start()
  expect(fetchMock).toHaveBeenCalledWith('/api/sign-in')
  expect(session.getSession()).toEqual({ status: 'signed-out', people: STAND_IN.people })
  expect(session.currentToken()).toBeNull()
})

test('signing in as a stand-in person holds their token', async () => {
  backendSays(STAND_IN)
  await session.start()
  session.signInAs(STAND_IN.people[0])
  expect(session.getSession()).toEqual({ status: 'signed-in' })
  expect(session.currentToken()).toBe('stand-in:dana')
})

test('a stand-in person stays signed in after a refresh', async () => {
  backendSays(STAND_IN)
  await session.start()
  session.signInAs(STAND_IN.people[1])

  vi.resetModules()
  const afterRefresh = await import('./session')
  await afterRefresh.start()
  expect(afterRefresh.getSession()).toEqual({ status: 'signed-in' })
  expect(afterRefresh.currentToken()).toBe('stand-in:sam')
})

test('signing out clears the token, and a refresh stays signed out', async () => {
  backendSays(STAND_IN)
  await session.start()
  session.signInAs(STAND_IN.people[0])
  await session.signOut()
  expect(session.getSession()).toEqual({ status: 'signed-out', people: STAND_IN.people })
  expect(session.currentToken()).toBeNull()

  vi.resetModules()
  const afterRefresh = await import('./session')
  await afterRefresh.start()
  expect(afterRefresh.getSession().status).toBe('signed-out')
})

test('signing out still signs out when local storage refuses to be changed', async () => {
  backendSays(STAND_IN)
  await session.start()
  session.signInAs(STAND_IN.people[0])
  const blocked = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  try {
    await session.signOut()
  } finally {
    blocked.mockRestore()
  }
  expect(session.getSession()).toEqual({ status: 'signed-out', people: STAND_IN.people })
  expect(session.currentToken()).toBeNull()
})

test('a saved token that is not one of the stand-in people is dropped', async () => {
  localStorage.setItem('accountable-sign-in', 'stand-in:mallory')
  backendSays(STAND_IN)
  await session.start()
  expect(session.getSession().status).toBe('signed-out')
  expect(session.currentToken()).toBeNull()
})

test('the app is told each time the session changes', async () => {
  backendSays(STAND_IN)
  const seen: string[] = []
  const stop = session.subscribe(() => seen.push(session.getSession().status))
  await session.start()
  session.signInAs(STAND_IN.people[0])
  await session.signOut()
  stop()
  session.signInAs(STAND_IN.people[0])
  expect(seen).toEqual(['signed-out', 'signed-in', 'signed-out'])
})

test('the stand-in never loads the Supabase library', async () => {
  backendSays(STAND_IN)
  await session.start()
  session.signInAs(STAND_IN.people[0])
  expect(supabase.createClient).not.toHaveBeenCalled()
})

test('when the backend cannot be reached, the session says so', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
  )
  await session.start()
  expect(session.getSession()).toEqual({ status: 'unreachable' })
})

test('an answer that is not a way to sign in counts as unreachable', async () => {
  backendSays({ detail: 'Not Found' }, 404)
  await session.start()
  expect(session.getSession()).toEqual({ status: 'unreachable' })
})

// ---- Supabase --------------------------------------------------------------------------------

test('without the stand-in, it opens Supabase with the address and key the backend gave', async () => {
  backendSays(SUPABASE)
  await session.start()
  expect(supabase.createClient).toHaveBeenCalledWith('https://project.supabase.example', 'publishable-key')
  expect(session.getSession()).toEqual({ status: 'signed-out', people: null })
})

test('a sign-in Supabase saved earlier is picked up', async () => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'saved-token' } }, error: null })
  backendSays(SUPABASE)
  await session.start()
  expect(session.getSession()).toEqual({ status: 'signed-in' })
  expect(session.currentToken()).toBe('saved-token')
})

test('a right email and password signs in', async () => {
  supabase.auth.signInWithPassword.mockResolvedValue({
    data: { session: { access_token: 'fresh-token' } },
    error: null,
  })
  backendSays(SUPABASE)
  await session.start()
  await session.signInWithPassword('dana@accountable.example', 'password12')
  expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
    email: 'dana@accountable.example',
    password: 'password12',
  })
  expect(session.getSession()).toEqual({ status: 'signed-in' })
  expect(session.currentToken()).toBe('fresh-token')
})

test('a refused sign-in says the email or password is wrong, and not which', async () => {
  supabase.auth.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: { name: 'AuthApiError', status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' },
  })
  backendSays(SUPABASE)
  await session.start()
  await expect(session.signInWithPassword('dana@accountable.example', 'nope')).rejects.toThrow(
    'Email or password is wrong.',
  )
  expect(session.getSession().status).toBe('signed-out')
})

test('a sign-in service that cannot be reached says so', async () => {
  supabase.auth.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' },
  })
  backendSays(SUPABASE)
  await session.start()
  await expect(session.signInWithPassword('dana@accountable.example', 'password12')).rejects.toThrow(
    "Accountable can't reach the sign-in service. Check your connection, then try again.",
  )
})

test.each([
  ['too many tries', { name: 'AuthApiError', status: 429, code: 'over_request_rate_limit', message: 'Rate limit' }],
  ['a fault in the service', { name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Oops' }],
  ['an email not confirmed', { name: 'AuthApiError', status: 400, code: 'email_not_confirmed', message: 'No' }],
  ['a refusal with no code', { name: 'AuthUnknownError', status: 400, message: 'Invalid login credentials' }],
])('a sign-in refused for another reason (%s) does not blame the email or password', async (_why, error) => {
  supabase.auth.signInWithPassword.mockResolvedValue({ data: { session: null }, error })
  backendSays(SUPABASE)
  await session.start()
  await expect(session.signInWithPassword('dana@accountable.example', 'password12')).rejects.toThrow(
    "Accountable couldn't sign you in. Try again in a moment.",
  )
  expect(session.getSession().status).toBe('signed-out')
})

test('a token the library refreshes replaces the old one', async () => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'old-token' } }, error: null })
  backendSays(SUPABASE)
  await session.start()
  supabase.state.told?.('TOKEN_REFRESHED', { access_token: 'new-token' })
  expect(session.currentToken()).toBe('new-token')
  expect(session.getSession()).toEqual({ status: 'signed-in' })
})

test('signing out of Supabase clears the token and the saved sign-in', async () => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'saved-token' } }, error: null })
  backendSays(SUPABASE)
  await session.start()
  await session.signOut()
  expect(supabase.auth.signOut).toHaveBeenCalled()
  expect(session.currentToken()).toBeNull()
  expect(session.getSession()).toEqual({ status: 'signed-out', people: null })
})

test('starting twice at once, as React does in development, opens Supabase once', async () => {
  backendSays(SUPABASE)
  await Promise.all([session.start(), session.start()])
  expect(supabase.createClient).toHaveBeenCalledTimes(1)
  expect(session.getSession()).toEqual({ status: 'signed-out', people: null })
})
