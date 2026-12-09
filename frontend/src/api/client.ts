// A small wrapper round fetch: JSON in and out, and one kind of error for everything that goes wrong.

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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, UNREACHABLE)
  }
  if (response.status === 204) return undefined as T
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    // An empty or non-JSON answer, such as the dev server's when the backend is down.
  }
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
