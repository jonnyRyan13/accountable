// Pieces the three record pages share: the trail, the details list and the short linked tables.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Contact, Deal, Who } from '../api/types'
import { addedBy } from '../lib/who'
import { CloseDate } from './CloseDate'
import { Money } from './Money'
import { StageTag, StatusTag } from './StageTag'

/** Where the page is, such as "Deals / Northwind renewal" (NAV-3). */
export function Trail({ to, section, name }: { to: string; section: string; name: string }) {
  return (
    <nav className="trail" aria-label="Breadcrumb">
      <Link to={to}>{section}</Link>
      <span aria-hidden="true"> / </span>
      <span aria-current="page">{name}</span>
    </nav>
  )
}

/** A record's fields as a list of labels and values. Empty values show a dash. */
export function Details({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="details">
      {items.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value === null || value === undefined || value === '' ? <span className="none">None</span> : value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Who added the record and who last changed it, under its details (REC-2). */
export function AddedBy({ record }: { record: Who }) {
  return <p className="added-by">{addedBy(record)}</p>
}

export function Section({
  title,
  count,
  action,
  children,
}: {
  title: string
  count?: number
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel record-section" aria-label={title}>
      <div className="panel-head">
        <h2>
          {title}
          {count !== undefined && <span className="section-count num">{count}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ContactsShortTable({ contacts }: { contacts: Contact[] }) {
  if (contacts.length === 0) return <p className="empty-line">No contacts yet.</p>
  return (
    <table className="table compact">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Job title</th>
          <th scope="col">Email</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {contacts.map((contact) => (
          <tr key={contact.id}>
            <td>
              <Link className="link strong" to={`/contacts/${contact.id}`}>
                {contact.name}
              </Link>
            </td>
            <td>{contact.job_title}</td>
            <td>{contact.email}</td>
            <td>
              <StatusTag status={contact.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function DealsShortTable({ deals, showOrganization = false }: { deals: Deal[]; showOrganization?: boolean }) {
  if (deals.length === 0) return <p className="empty-line">No deals yet.</p>
  return (
    <table className="table compact">
      <thead>
        <tr>
          <th scope="col">Name</th>
          {showOrganization && <th scope="col">Organization</th>}
          <th scope="col">Stage</th>
          <th scope="col" className="right">
            Value
          </th>
          <th scope="col">Close date</th>
        </tr>
      </thead>
      <tbody>
        {deals.map((deal) => (
          <tr key={deal.id}>
            <td>
              <Link className="link strong" to={`/deals/${deal.id}`}>
                {deal.name}
              </Link>
            </td>
            {showOrganization && (
              <td>
                <Link className="link" to={`/organizations/${deal.organization_id}`}>
                  {deal.organization_name}
                </Link>
              </td>
            )}
            <td>
              <StageTag stage={deal.stage} />
            </td>
            <td className="right">
              <Money value={deal.value} />
            </td>
            <td>
              <CloseDate deal={deal} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
