// A small wrapper round fetch: JSON in and out, the sign-in's token on every request, and one
// kind of error for everything that goes wrong.

import { currentToken, renewToken, signOut } from '../auth/session'

export class ApiError extends Error {
  /** The HTTP status; 0 when the backend couldn't be reached at all. */
  status: number
  /** For a 422: what is wrong with each field, in words. */
  fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }

  get notFound(): boolean {
    return this.status === 404
  }
}

export const UNREACHABLE = "Accountable can't reach its backend. Check that it is still running, then try again."

/** One request to the backend, with this token. */
async function send(method: string, path: string, body: unknown, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  try {
    return await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, UNREACHABLE)
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let token = currentToken()
  let response = await send(method, path, body, token)
  if (response.status === 401 && token !== null) {
    // The token may have run out while the sign-in itself is still good: one refresh, one more try.
    const renewed = await renewToken(token)
    if (renewed !== null && renewed !== token) {
      token = renewed
      response = await send(method, path, body, token)
    }
  }
  if (response.status === 204) return undefined as T
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    // An empty or non-JSON answer, such as the dev server's when the backend is down.
  }
  // The sign-in ran out (AUTH-5), and a refresh didn't help. An answer to a token that has since been
  // replaced doesn't count.
  if (response.status === 401 && token !== null && token === currentToken()) void signOut()
  if (!response.ok) {
    const info = (data ?? {}) as { detail?: unknown; errors?: Record<string, string> }
    const said = typeof info.detail === 'string' ? info.detail : null
    // The backend answers its own faults in JSON. A 5xx without that came from the dev server
    // standing in for a backend that isn't running.
    if (response.status >= 500) throw new ApiError(response.status, said ?? UNREACHABLE)
    const message = said ?? 'Something went wrong.'
    throw new ApiError(response.status, message, info.errors ?? {})
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}
