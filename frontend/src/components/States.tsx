// What a screen shows while it loads, when it is empty, when the backend can't be reached,
// and when a record is gone (GEN-7).

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, UNREACHABLE } from '../api/client'

export function Loading({ what = 'Loading' }: { what?: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{what}…</p>
    </div>
  )
}

export function EmptyState({ line, action }: { line: string; action?: ReactNode }) {
  return (
    <div className="state">
      <p className="state-line">{line}</p>
      {action}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof ApiError ? error.message : UNREACHABLE
  return (
    <div className="panel state" role="alert">
      <p className="state-line">Something is in the way.</p>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" style={{ marginTop: 16 }} onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function DeletedRecord({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  return (
    <div className="panel state">
      <p className="state-line">This record was deleted</p>
      <Link className="link" to={backTo}>
        Back to {backLabel}
      </Link>
    </div>
  )
}

/**
 * True when the latest answer says the record no longer exists. A copy fetched earlier is still
 * held after that answer (reached with the Back button, say), so a page checks this before showing it.
 */
export function isGone(query: { error: unknown }): boolean {
  return query.error instanceof ApiError && query.error.notFound
}

/** The usual handling of a query: loading, then an error or a missing record, then the page. */
export function QueryState({
  query, backTo, backLabel,
}: {
  query: { isPending: boolean; error: unknown; refetch: () => unknown }
  backTo?: string
  backLabel?: string
}) {
  if (query.isPending) return <Loading />
  if (query.error) {
    if (query.error instanceof ApiError && query.error.notFound && backTo && backLabel) {
      return <DeletedRecord backTo={backTo} backLabel={backLabel} />
    }
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />
  }
  return null
}
