import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useContacts } from '../api/hooks'
import type { Contact } from '../api/types'
import { DataTable, type Column } from '../components/DataTable'
import { DeleteDialog } from '../components/DeleteDialog'
import { FilterPills } from '../components/FilterPills'
import { StatusTag } from '../components/StageTag'
import { EmptyState, QueryState } from '../components/States'
import { STATUSES } from '../lib/stages'
import { useTableState } from '../lib/useTableState'
import { ContactForm } from './ContactForm'

const columns: Column<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (contact) => contact.name,
    render: (contact) => (
      <Link className="link strong" to={`/contacts/${contact.id}`}>
        {contact.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (contact) => contact.organization_name,
    render: (contact) =>
      contact.organization_id ? (
        <Link className="link" to={`/organizations/${contact.organization_id}`}>
          {contact.organization_name}
        </Link>
      ) : null,
  },
  { id: 'job_title', header: 'Job title', value: (contact) => contact.job_title },
  {
    id: 'email',
    header: 'Email',
    value: (contact) => contact.email,
    render: (contact) =>
      contact.email ? (
        <a className="link" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
      ) : null,
  },
  {
    id: 'phone',
    header: 'Phone',
    value: (contact) => contact.phone,
    render: (contact) => <span className="num">{contact.phone}</span>,
  },
  {
    id: 'status',
    header: 'Status',
    value: (contact) => contact.status,
    render: (contact) => <StatusTag status={contact.status} />,
  },
]

export function Contacts() {
  const query = useContacts()
  const [state, setState] = useTableState({ sort: 'name' })
  const [form, setForm] = useState<{ contact?: Contact } | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const all = query.data

  // CON-1: All, Lead, Qualified, Customer, each with its count.
  const options = useMemo(
    () => [
      { value: 'All', count: all?.length ?? 0 },
      ...STATUSES.map((status) => ({
        value: status as string,
        count: all?.filter((contact) => contact.status === status).length ?? 0,
      })),
    ],
    [all],
  )
  const rows = useMemo(
    () => (all ?? []).filter((contact) => state.filter === 'All' || contact.status === state.filter),
    [all, state.filter],
  )
  const add = (
    <button type="button" className="btn primary" onClick={() => setForm({})}>
      Add contact
    </button>
  )

  return (
    <>
      <div className="page-head">
        <h1>Contacts</h1>
        {add}
      </div>
      {all ? (
        <DataTable
          rows={rows}
          total={all.length}
          columns={columns}
          state={state}
          onStateChange={setState}
          noun="contacts"
          rowKey={(contact) => contact.id}
          empty={<EmptyState line="No contacts yet." action={add} />}
          toolbar={
            <FilterPills
              label="Status"
              options={options}
              value={state.filter}
              onChange={(filter) => setState({ ...state, filter, page: 1 })}
            />
          }
          actions={(contact) => (
            <>
              <button
                type="button"
                className="btn-text"
                aria-label={`Edit ${contact.name}`}
                onClick={() => setForm({ contact })}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn-text danger"
                aria-label={`Delete ${contact.name}`}
                onClick={() => setDeleting(contact)}
              >
                Delete
              </button>
            </>
          )}
        />
      ) : (
        <QueryState query={query} />
      )}
      {form && <ContactForm contact={form.contact} onClose={() => setForm(null)} />}
      {deleting && (
        <DeleteDialog kind="contacts" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  )
}
