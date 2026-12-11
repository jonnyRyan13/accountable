import { ApiError } from '../api/client'

/**
 * True when the latest answer says the record no longer exists. A copy fetched earlier is still
 * held after that answer (reached with the Back button, say), so a page checks this before showing it.
 */
export function isGone(query: { error: unknown }): boolean {
  return query.error instanceof ApiError && query.error.notFound
}
