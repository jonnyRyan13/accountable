import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useOrganizations } from '../api/hooks'
import type { Organization } from '../api/types'
import { DataTable, type Column } from '../components/DataTable'
import { DeleteDialog } from '../components/DeleteDialog'
import { Money } from '../components/Money'
import { EmptyState, QueryState } from '../components/States'
import { useTableState } from '../lib/useTableState'
import { websiteHref, websiteLabel } from '../lib/website'
import { OrganizationForm } from './OrganizationForm'

const columns: Column<Organization>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (org) => org.name,
    render: (org) => (
      <Link className="link strong" to={`/organizations/${org.id}`}>
        {org.name}
      </Link>
    ),
  },
  { id: 'industry', header: 'Industry', value: (org) => org.industry },
  {
    id: 'website',
    header: 'Website',
    value: (org) => (org.website ? websiteLabel(org.website) : null),
    render: (org) =>
      org.website ? (
        <a className="link" href={websiteHref(org.website)} target="_blank" rel="noreferrer">
          {websiteLabel(org.website)}
        </a>
      ) : null,
  },
  {
    id: 'contacts',
    header: 'Contacts',
    value: (org) => org.contact_count,
    render: (org) => <span className="num">{org.contact_count}</span>,
    searchable: false,
    align: 'right',
  },
  {
    id: 'open_deals',
    header: 'Open deals',
    value: (org) => org.open_deal_count,
    render: (org) => <span className="num">{org.open_deal_count}</span>,
    searchable: false,
    align: 'right',
  },
  {
    id: 'open_value',
    header: 'Open value',
    value: (org) => org.open_value,
    render: (org) => <Money value={org.open_value} />,
    searchable: false,
    align: 'right',
  },
]

export function Organizations() {
  const query = useOrganizations()
  const [state, setState] = useTableState({ sort: 'name' })
  const [form, setForm] = useState<{ organization?: Organization } | null>(null)
  const [deleting, setDeleting] = useState<Organization | null>(null)
  const add = (
    <button type="button" className="btn primary" onClick={() => setForm({})}>
      Add organization
    </button>
  )

  return (
    <>
      <div className="page-head">
        <h1>Organizations</h1>
        {add}
      </div>
      {query.data ? (
        <DataTable
          rows={query.data}
          total={query.data.length}
          columns={columns}
          state={state}
          onStateChange={setState}
          noun="organizations"
          rowKey={(org) => org.id}
          empty={<EmptyState line="No organizations yet." action={add} />}
          actions={(org) => (
            <>
              <button
                type="button"
                className="btn-text"
                aria-label={`Edit ${org.name}`}
                onClick={() => setForm({ organization: org })}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn-text danger"
                aria-label={`Delete ${org.name}`}
                onClick={() => setDeleting(org)}
              >
                Delete
              </button>
            </>
          )}
        />
      ) : (
        <QueryState query={query} />
      )}
      {form && <OrganizationForm organization={form.organization} onClose={() => setForm(null)} />}
      {deleting && (
        <DeleteDialog kind="organizations" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  )
}
