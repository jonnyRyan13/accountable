import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useOrganization } from '../api/hooks'
import { DeleteDialog } from '../components/DeleteDialog'
import { AddedBy, ContactsShortTable, DealsShortTable, Details, Section, Trail } from '../components/RecordParts'
import { QueryState } from '../components/States'
import { isGone } from '../lib/isGone'
import { websiteHref, websiteLabel } from '../lib/website'
import { ContactForm } from './ContactForm'
import { DealForm } from './DealForm'
import { OrganizationForm } from './OrganizationForm'

/** ORG-1: an organization's details, its contacts and its deals. */
export function OrganizationPage() {
  const id = Number(useParams().id)
  const query = useOrganization(id)
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'contact' | 'deal' | null>(null)
  const organization = query.data

  if (!organization || isGone(query))
    return <QueryState query={query} backTo="/organizations" backLabel="Organizations" />

  return (
    <>
      <Trail to="/organizations" section="Organizations" name={organization.name} />
      <div className="page-head">
        <h1>{organization.name}</h1>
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
              { label: 'Industry', value: organization.industry },
              {
                label: 'Website',
                value: organization.website && (
                  <a className="link" href={websiteHref(organization.website)} target="_blank" rel="noreferrer">
                    {websiteLabel(organization.website)}
                  </a>
                ),
              },
              { label: 'Notes', value: organization.notes },
            ]}
          />
          <AddedBy record={organization} />
        </Section>

        <div className="record-main">
          <Section
            title="Contacts"
            count={organization.contacts.length}
            action={
              <button type="button" className="btn small" onClick={() => setDialog('contact')}>
                Add contact
              </button>
            }
          >
            <ContactsShortTable contacts={organization.contacts} />
          </Section>
          <Section
            title="Deals"
            count={organization.deals.length}
            action={
              <button type="button" className="btn small" onClick={() => setDialog('deal')}>
                Add deal
              </button>
            }
          >
            <DealsShortTable deals={organization.deals} />
          </Section>
        </div>
      </div>

      {dialog === 'edit' && <OrganizationForm organization={organization} onClose={() => setDialog(null)} />}
      {dialog === 'contact' && <ContactForm organizationId={organization.id} onClose={() => setDialog(null)} />}
      {dialog === 'deal' && <DealForm preset={{ organizationId: organization.id }} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <DeleteDialog
          kind="organizations"
          id={organization.id}
          name={organization.name}
          onClose={() => setDialog(null)}
          onDeleted={() => navigate('/organizations')}
        />
      )}
    </>
  )
}
