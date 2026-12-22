import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useContact } from '../api/hooks'
import { DeleteDialog } from '../components/DeleteDialog'
import { AddedBy, DealsShortTable, Details, Section, Trail } from '../components/RecordParts'
import { StatusTag } from '../components/StageTag'
import { QueryState } from '../components/States'
import { isGone } from '../lib/isGone'
import { Timeline } from '../components/Timeline'
import { ContactForm } from './ContactForm'

/** CON-2: a contact's details, their organization, the deals they are the main contact on, and their timeline. */
export function ContactPage() {
  const id = Number(useParams().id)
  const query = useContact(id)
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const contact = query.data

  if (!contact || isGone(query)) return <QueryState query={query} backTo="/contacts" backLabel="Contacts" />

  return (
    <>
      <Trail to="/contacts" section="Contacts" name={contact.name} />
      <div className="page-head">
        <h1>{contact.name}</h1>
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
              { label: 'Status', value: <StatusTag status={contact.status} /> },
              {
                label: 'Organization',
                value: contact.organization_id && (
                  <Link className="link" to={`/organizations/${contact.organization_id}`}>
                    {contact.organization_name}
                  </Link>
                ),
              },
              { label: 'Job title', value: contact.job_title },
              {
                label: 'Email',
                value: contact.email && (
                  <a className="link" href={`mailto:${contact.email}`}>
                    {contact.email}
                  </a>
                ),
              },
              { label: 'Phone', value: contact.phone && <span className="num">{contact.phone}</span> },
            ]}
          />
          <AddedBy record={contact} />
        </Section>

        <div className="record-main">
          <Section title="Deals" count={contact.deals.length}>
            {contact.deals.length === 0 ? (
              <p className="empty-line">Not the main contact on any deal.</p>
            ) : (
              <DealsShortTable deals={contact.deals} showOrganization />
            )}
          </Section>
          <Timeline entries={contact.timeline} target={{ contact_id: contact.id }} />
        </div>
      </div>

      {dialog === 'edit' && <ContactForm contact={contact} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <DeleteDialog
          kind="contacts"
          id={contact.id}
          name={contact.name}
          onClose={() => setDialog(null)}
          onDeleted={() => navigate('/contacts')}
        />
      )}
    </>
  )
}
