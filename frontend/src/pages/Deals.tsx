import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDeals } from '../api/hooks'
import type { Deal } from '../api/types'
import { CloseDate } from '../components/CloseDate'
import { DataTable, type Column } from '../components/DataTable'
import { DeleteDialog } from '../components/DeleteDialog'
import { FilterPills } from '../components/FilterPills'
import { Money } from '../components/Money'
import { StageTag } from '../components/StageTag'
import { EmptyState, QueryState } from '../components/States'
import { STAGES } from '../lib/stages'
import { useTableState } from '../lib/useTableState'
import { DealForm } from './DealForm'

const columns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (deal) => deal.name,
    render: (deal) => (
      <Link className="link strong" to={`/deals/${deal.id}`}>
        {deal.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (deal) => deal.organization_name,
    render: (deal) => (
      <Link className="link" to={`/organizations/${deal.organization_id}`}>
        {deal.organization_name}
      </Link>
    ),
  },
  {
    id: 'contact',
    header: 'Main contact',
    value: (deal) => deal.contact_name,
    render: (deal) =>
      deal.contact_id ? (
        <Link className="link" to={`/contacts/${deal.contact_id}`}>
          {deal.contact_name}
        </Link>
      ) : null,
  },
  {
    id: 'stage',
    header: 'Stage',
    value: (deal) => deal.stage,
    // Sorts in pipeline order, not by the alphabet.
    sortValue: (deal) => STAGES.indexOf(deal.stage),
    render: (deal) => <StageTag stage={deal.stage} />,
  },
  {
    id: 'value',
    header: 'Value',
    value: (deal) => deal.value,
    render: (deal) => <Money value={deal.value} />,
    searchable: false,
    align: 'right',
  },
  {
    id: 'probability',
    header: 'Probability',
    value: (deal) => deal.probability,
    render: (deal) => <span className="num">{deal.probability}%</span>,
    searchable: false,
    align: 'right',
  },
  {
    id: 'close_date',
    header: 'Close date',
    value: (deal) => deal.close_date,
    render: (deal) => <CloseDate deal={deal} />,
    searchable: false,
  },
]

/** DEALS-2: All, Open, Won, Lost, and each stage. */
function matchesFilter(deal: Deal, filter: string): boolean {
  if (filter === 'All') return true
  if (filter === 'Open') return deal.is_open
  return deal.stage === filter
}

const FILTERS = ['All', 'Open', 'Won', 'Lost', 'New', 'Qualified', 'Proposal', 'Negotiation']

export function Deals() {
  const query = useDeals()
  const [state, setState] = useTableState({ sort: 'close_date' })
  const [form, setForm] = useState<{ deal?: Deal } | null>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)
  const all = query.data

  const filter = FILTERS.includes(state.filter) ? state.filter : 'All'
  const options = useMemo(
    () => FILTERS.map((value) => ({ value, count: (all ?? []).filter((deal) => matchesFilter(deal, value)).length })),
    [all],
  )
  const rows = useMemo(() => (all ?? []).filter((deal) => matchesFilter(deal, filter)), [all, filter])
  const add = (
    <button type="button" className="btn primary" onClick={() => setForm({})}>
      Add deal
    </button>
  )

  return (
    <>
      <div className="page-head">
        <h1>Deals</h1>
        {add}
      </div>
      {all ? (
        <DataTable
          rows={rows}
          total={all.length}
          columns={columns}
          state={{ ...state, filter }}
          onStateChange={setState}
          noun="deals"
          rowKey={(deal) => deal.id}
          empty={<EmptyState line="No deals yet." action={add} />}
          toolbar={
            <FilterPills
              label="Stage"
              options={options}
              value={filter}
              onChange={(next) => setState({ ...state, filter: next, page: 1 })}
            />
          }
          actions={(deal) => (
            <>
              <button
                type="button"
                className="btn-text"
                aria-label={`Edit ${deal.name}`}
                onClick={() => setForm({ deal })}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn-text danger"
                aria-label={`Delete ${deal.name}`}
                onClick={() => setDeleting(deal)}
              >
                Delete
              </button>
            </>
          )}
        />
      ) : (
        <QueryState query={query} />
      )}
      {form && <DealForm deal={form.deal} onClose={() => setForm(null)} />}
      {deleting && (
        <DeleteDialog kind="deals" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  )
}
