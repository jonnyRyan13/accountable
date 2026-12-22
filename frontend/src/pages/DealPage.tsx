import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useDeal } from '../api/hooks'
import { CloseDate } from '../components/CloseDate'
import { DeleteDialog } from '../components/DeleteDialog'
import { Money } from '../components/Money'
import { AddedBy, Details, Section, Trail } from '../components/RecordParts'
import { StageTag } from '../components/StageTag'
import { Timeline } from '../components/Timeline'
import { QueryState } from '../components/States'
import { isGone } from '../lib/isGone'
import { DealForm } from './DealForm'

/** DEALS-3: a deal's details, links to its organization and main contact, and its timeline. */
export function DealPage() {
  const id = Number(useParams().id)
  const query = useDeal(id)
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const deal = query.data

  if (!deal || isGone(query)) return <QueryState query={query} backTo="/deals" backLabel="Deals" />

  // A main contact who has since moved to another organization is shown with it, so the mismatch is plain.
  const contactElsewhere = deal.contact_id !== null && deal.contact_organization_id !== deal.organization_id

  return (
    <>
      <Trail to="/deals" section="Deals" name={deal.name} />
      <div className="page-head">
        <h1>{deal.name}</h1>
        <div className="page-actions">
          <button type="button" className="btn" onClick={() => setDialog('edit')}>
            Edit
          </button>
          <button type="button" className="btn danger" onClick={() => setDialog('delete')}>
            Delete
          </button>
        </div>
      </div>

      <div className="record-grid">
        <Section title="Details">
          <Details
            items={[
              { label: 'Stage', value: <StageTag stage={deal.stage} /> },
              { label: 'Value', value: <Money value={deal.value} /> },
              { label: 'Probability of close', value: <span className="num">{deal.probability}%</span> },
              { label: deal.is_open ? 'Expected close date' : 'Closed on', value: <CloseDate deal={deal} /> },
              {
                label: 'Organization',
                value: (
                  <Link className="link" to={`/organizations/${deal.organization_id}`}>
                    {deal.organization_name}
                  </Link>
                ),
              },
              {
                label: 'Main contact',
                value: deal.contact_id && (
                  <>
                    <Link className="link" to={`/contacts/${deal.contact_id}`}>
                      {deal.contact_name}
                    </Link>
                    {contactElsewhere && (
                      <span className="sub"> at {deal.contact_organization_name ?? 'no organization'}</span>
                    )}
                  </>
                ),
              },
            ]}
          />
          <AddedBy record={deal} />
        </Section>

        <div className="record-main">
          <Timeline entries={deal.timeline} target={{ deal_id: deal.id }} />
        </div>
      </div>

      {dialog === 'edit' && <DealForm deal={deal} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <DeleteDialog
          kind="deals"
          id={deal.id}
          name={deal.name}
          onClose={() => setDialog(null)}
          onDeleted={() => navigate('/deals')}
        />
      )}
    </>
  )
}
