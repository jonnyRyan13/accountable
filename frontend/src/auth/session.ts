// The one place that knows how sign-in works (AUTH-1 to AUTH-10). It asks the backend how to
// sign in, signs in and out, holds the token the API client sends, and tells the app when any
// of that changes. Supabase's library is loaded only when the stand-in is off.

import type { SupabaseClient } from '@supabase/supabase-js'

/** One of the stand-in's fixed people (AUTH-9), as `GET /api/sign-in` gives them. */
export type StandInPerson = { token: string; name: string; email: string }

/** The answer of `GET /api/sign-in`. */
type SignInWay =
  { kind: 'stand-in'; people: StandInPerson[] } | { kind: 'supabase'; url: string; publishable_key: string }

export type Session =
  | { status: 'loading' }
  /** The backend didn't say how to sign in. */
  | { status: 'unreachable' }
  /** `people` is the stand-in's people, or null when sign-in is by email and password. */
  | { status: 'signed-out'; people: StandInPerson[] | null }
  | { status: 'signed-in' }

export const WRONG = 'Email or password is wrong.'
export const SIGN_IN_FAILED = "Accountable couldn't sign you in. Try again in a moment."
export const SIGN_IN_UNREACHABLE = "Accountable can't reach the sign-in service. Check your connection, then try again."

/** Where the stand-in's token is kept, so a refresh stays signed in (AUTH-5). Supabase keeps its own. */
const SAVED = 'accountable-sign-in'

let session: Session = { status: 'loading' }
let token: string | null = null
let people: StandInPerson[] | null = null
/** Supabase's client, once asked for. Kept as a promise so two calls at once still open only one. */
let supabase: Promise<SupabaseClient> | null = null
/** The refresh under way, if any. */
let renewing: Promise<void> | null = null
/** Counts calls to start(), so an older one that answers late changes nothing. */
let starts = 0
const listeners = new Set<() => void>()

export function getSession(): Session {
  return session
}

/** The token to send with each request, or null when signed out. */
export function currentToken(): string | null {
  return token
}

/** Calls `listener` after every change. Returns the function that stops it. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function change(next: Session, nextToken: string | null = null) {
  session = next
  token = nextToken
  listeners.forEach((listener) => listener())
}

/** Signed in with this token, or signed out when there is none. */
function hold(nextToken: string | null) {
  if (nextToken === token && session.status !== 'loading') return
  change(nextToken ? { status: 'signed-in' } : { status: 'signed-out', people }, nextToken)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isStandInPerson(value: unknown): value is StandInPerson {
  return (
    isRecord(value) &&
    typeof value.token === 'string' &&
    typeof value.name === 'string' &&
    typeof value.email === 'string'
  )
}

/** Checks the backend's answer where it comes in. Throws when it isn't a way to sign in. */
function readWay(answer: unknown): SignInWay {
  if (isRecord(answer)) {
    if (answer.kind === 'stand-in' && Array.isArray(answer.people) && answer.people.every(isStandInPerson)) {
      return { kind: 'stand-in', people: answer.people }
    }
    if (answer.kind === 'supabase' && typeof answer.url === 'string' && typeof answer.publishable_key === 'string') {
      return { kind: 'supabase', url: answer.url, publishable_key: answer.publishable_key }
    }
  }
  throw new Error('GET /api/sign-in gave no way to sign in.')
}

async function askWay(): Promise<SignInWay> {
  const response = await fetch('/api/sign-in')
  if (!response.ok) throw new Error(`GET /api/sign-in answered ${response.status}.`)
  return readWay(await response.json())
}

async function loadSupabase(url: string, key: string): Promise<SupabaseClient> {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(url, key)
  // The library refreshes the token before it runs out, and says so here.
  client.auth.onAuthStateChange((_event, saved) => {
    if (session.status !== 'loading') hold(saved?.access_token ?? null)
  })
  return client
}

/** One Supabase client per page, however often start() runs: a second would fight over the saved sign-in. */
function openSupabase(url: string, key: string): Promise<SupabaseClient> {
  if (!supabase) {
    const opening = loadSupabase(url, key)
    supabase = opening
    // A library that failed to load is asked for again by the next start().
    opening.catch(() => {
      if (supabase === opening) supabase = null
    })
  }
  return supabase
}

/** Asks the backend how to sign in, and picks up a sign-in saved earlier. The app calls it once, as it opens. */
export async function start(): Promise<void> {
  const mine = ++starts
  if (session.status !== 'loading') change({ status: 'loading' })
  try {
    const way = await askWay()
    let saved: string | null
    if (way.kind === 'stand-in') {
      saved = localStorage.getItem(SAVED)
      if (!way.people.some((person) => person.token === saved)) saved = null
    } else {
      const client = await openSupabase(way.url, way.publishable_key)
      saved = (await client.auth.getSession()).data.session?.access_token ?? null
    }
    if (mine !== starts) return
    people = way.kind === 'stand-in' ? way.people : null
    hold(saved)
  } catch {
    if (mine === starts) change({ status: 'unreachable' })
  }
}

/** Signs in as one of the stand-in's people. No password is asked for (AUTH-9). */
export function signInAs(person: StandInPerson): void {
  localStorage.setItem(SAVED, person.token)
  hold(person.token)
}

/** Signs in through Supabase. Throws an Error whose message is the sentence to show (AUTH-3). */
export async function signInWithPassword(email: string, password: string): Promise<void> {
  if (!supabase) throw new Error(SIGN_IN_UNREACHABLE)
  let result: Awaited<ReturnType<SupabaseClient['auth']['signInWithPassword']>>
  try {
    result = await (await supabase).auth.signInWithPassword({ email, password })
  } catch {
    throw new Error(SIGN_IN_UNREACHABLE)
  }
  if (result.error) {
    // The library's name for "the request never got an answer".
    if (result.error.name === 'AuthRetryableFetchError') throw new Error(SIGN_IN_UNREACHABLE)
    // Supabase's code for a wrong email or password. Anything else, such as too many tries, is not the person's fault.
    throw new Error(result.error.code === 'invalid_credentials' ? WRONG : SIGN_IN_FAILED)
  }
  hold(result.data.session.access_token)
}

/** Asks Supabase for a new token and holds it. Holds nothing new when Supabase gives none or can't be reached. */
async function refresh(client: Promise<SupabaseClient>, stale: string): Promise<void> {
  try {
    const { data } = await (await client).auth.refreshSession()
    if (data.session && token === stale) hold(data.session.access_token)
  } catch {
    // No new token. The caller signs out.
  }
}

/**
 * A newer token than `stale`, for one more try at a request the backend refused (AUTH-5). Null when
 * there is none: the stand-in has nothing to refresh, and Supabase may say the sign-in is over.
 */
export async function renewToken(stale: string): Promise<string | null> {
  // Replaced while the request was away, by the library or by another request's refresh.
  if (token !== stale) return token
  if (!supabase) return null
  // Requests refused at the same moment share one refresh.
  renewing ??= refresh(supabase, stale).finally(() => {
    renewing = null
  })
  await renewing
  return token === stale ? null : token
}

/** Signs out here: the token and the saved sign-in go. Also what happens when the sign-in runs out. */
export async function signOut(): Promise<void> {
  try {
    localStorage.removeItem(SAVED)
  } catch {
    // A browser can block local storage. The person is signed out all the same.
  }
  hold(null)
  // "local" ends this browser's sign-in only, not the same person's on another computer.
  await (await supabase)?.auth.signOut({ scope: 'local' })
}
