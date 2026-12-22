// A timeline (TIME-1 to TIME-3): the "Log activity" form, then activities and stage changes,
// newest first. On a contact's page, entries from their deals name the deal and link to it.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Activity, TimelineEntry } from '../api/types'
import { formatDate, formatDateTime } from '../lib/dates'
import { movedBy, personOrSample } from '../lib/who'
import { EditActivity, LogActivity } from '../pages/ActivityForm'
import { DeleteDialog } from './DeleteDialog'
import { DoneCheckbox } from './DoneCheckbox'

type Props = {
  entries: TimelineEntry[]
  /** What a new activity is logged against. */
  target: { contact_id: number } | { deal_id: number }
}

export function Timeline({ entries, target }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)

  return (
    <section className="panel record-section" aria-label="Timeline">
      <div className="panel-head">
        <h2>Timeline</h2>
      </div>
      <LogActivity target={target} />
      {entries.length === 0 ? (
        <p className="empty-line">Nothing logged yet.</p>
      ) : (
        <ol className="timeline">
          {entries.map((entry) => (
            <li key={`${entry.kind}-${entry.id}`} className="entry" data-kind={entry.kind}>
              {entry.kind === 'activity' ? (
                <ActivityEntry entry={entry} onEdit={() => setEditing(entry)} onDelete={() => setDeleting(entry)} />
              ) : (
                <>
                  <div className="entry-head">
                    <span className="tag stage">Stage</span>
                    <span className="when">{formatDateTime(entry.when)}</span>
                  </div>
                  <p className="entry-text">{movedBy(entry.from_stage, entry.to_stage, entry.changed_by_name)}</p>
                  <DealLine id={entry.deal_id} name={entry.deal_name} />
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {editing && <EditActivity activity={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog kind="activities" id={deleting.id} name="this activity" onClose={() => setDeleting(null)} />
      )}
    </section>
  )
}

function DealLine({ id, name }: { id: number | null; name: string | null }) {
  if (id === null || !name) return null
  return (
    <p className="entry-deal">
      Deal:{' '}
      <Link className="link" to={`/deals/${id}`}>
        {name}
      </Link>
    </p>
  )
}

function ActivityEntry({
  entry,
  onEdit,
  onDelete,
}: {
  entry: Extract<TimelineEntry, { kind: 'activity' }>
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <>
      <div className="entry-head">
        <span className={`tag ${entry.type.toLowerCase()}`}>{entry.type}</span>
        <span className="when">{formatDateTime(entry.when)}</span>
        <span className="entry-who">{personOrSample(entry.created_by_name)}</span>
        <span className="entry-actions">
          <button type="button" className="btn-text" aria-label={`Edit: ${entry.description}`} onClick={onEdit}>
            Edit
          </button>
          <button
            type="button"
            className="btn-text danger"
            aria-label={`Delete: ${entry.description}`}
            onClick={onDelete}
          >
            Delete
          </button>
        </span>
      </div>
      <p className="entry-text">{entry.description}</p>
      <DealLine id={entry.deal_id} name={entry.deal_name} />
      {entry.follow_up_date && (
        <div className={`follow-up${entry.done ? ' is-done' : ''}`}>
          <DoneCheckbox id={entry.id} done={entry.done} about={entry.description} />
          <span className="follow-up-date">
            Follow up on{' '}
            <span className={`when${entry.follow_up_state === 'overdue' ? ' late' : ''}`}>
              {formatDate(entry.follow_up_date)}
            </span>
          </span>
          {entry.follow_up_state === 'overdue' && <span className="tag overdue">Overdue</span>}
        </div>
      )}
    </>
  )
}
