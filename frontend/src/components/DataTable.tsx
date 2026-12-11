// The one table behind Organizations, Contacts and Deals (TBL-1 to TBL-6), on TanStack Table.
// Its search, sort and page are held by the caller, who keeps them in the address.

import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { useMemo, type ReactNode } from 'react'
import { PAGE_SIZE, toggleSort, type TableState } from '../lib/tableState'

export type Column<T> = {
  id: string
  header: string
  /** The value the column sorts by: a number for money and counts, 2026-12-07 for dates, else text. */
  value: (row: T) => string | number | null | undefined
  /** What to sort by, when it isn't the value: a stage's place in the pipeline, say. */
  sortValue?: (row: T) => string | number
  /** What the cell shows, when it is more than the value. */
  render?: (row: T) => ReactNode
  /** Text columns are searched; set false for numbers and dates. */
  searchable?: boolean
  align?: 'right'
}

type Props<T> = {
  rows: T[]
  /** How many records there are before any filter, for "18 of 64 contacts". */
  total: number
  columns: Column<T>[]
  state: TableState
  onStateChange: (next: TableState) => void
  /** The plural noun for the count line and messages, such as "contacts". */
  noun: string
  rowKey: (row: T) => string | number
  /** Edit and Delete for a row. */
  actions?: (row: T) => ReactNode
  /** Controls beside the search box, such as a status filter. */
  toolbar?: ReactNode
  /** Shown instead of the table when there are no records at all. */
  empty?: ReactNode
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

/** Ascending order: numbers by size, text without regard to case. The table reverses it for descending. */
function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'en', { sensitivity: 'base', numeric: true })
}

export function DataTable<T>({
  rows,
  total,
  columns,
  state,
  onStateChange,
  noun,
  rowKey,
  actions,
  toolbar,
  empty,
}: Props<T>) {
  const columnDefs = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => column.value(row) ?? undefined,
        sortFn: (a: any, b: any, columnId: string) =>
          column.sortValue
            ? compare(column.sortValue(a.original), column.sortValue(b.original))
            : compare(a.getValue(columnId), b.getValue(columnId)),
        sortUndefined: 'last' as const,
        enableGlobalFilter: column.searchable !== false,
      })),
    [columns],
  )

  const table = useTable({
    features,
    columns: columnDefs as any,
    data: rows,
    state: {
      sorting: [{ id: state.sort, desc: state.desc }],
      globalFilter: state.q,
      pagination: { pageIndex: state.page - 1, pageSize: PAGE_SIZE },
      columnFilters: [],
    },
    getColumnCanGlobalFilter: (column: any) => column.columnDef.enableGlobalFilter !== false,
    globalFilterFn: ((row: any, columnId: string, search: string) =>
      String(row.getValue(columnId) ?? '')
        .toLowerCase()
        .includes(String(search).trim().toLowerCase())) as any,
    autoResetPageIndex: false,
    enableSortingRemoval: false,
  } as any)

  const matching = table.getPrePaginatedRowModel().rows.length
  const pageCount = Math.max(1, Math.ceil(matching / PAGE_SIZE))
  // A page past the end (after a delete, or a typed address) shows the last page.
  const page = Math.min(state.page, pageCount)
  const pageRows =
    page === state.page
      ? table.getRowModel().rows
      : table.getPrePaginatedRowModel().rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const byId = new Map(columns.map((column) => [column.id, column]))
  const narrowed = matching !== total

  if (total === 0 && empty) return <div className="panel table-panel">{empty}</div>

  return (
    <div className="panel table-panel">
      <div className="table-tools">
        <input
          type="search"
          className="input search"
          placeholder={`Search ${noun}`}
          aria-label={`Search ${noun}`}
          value={state.q}
          onChange={(event) => onStateChange({ ...state, q: event.target.value, page: 1 })}
        />
        {toolbar}
        <span className="table-count num" role="status">
          {narrowed ? `${matching} of ${total} ${noun}` : `${total} ${noun}`}
        </span>
      </div>

      {matching === 0 ? (
        <div className="state">
          <p className="state-line">{state.q ? `No ${noun} match "${state.q}".` : `No ${noun} match this filter.`}</p>
          <button
            type="button"
            className="btn"
            onClick={() => onStateChange({ ...state, q: '', filter: state.q ? state.filter : 'All', page: 1 })}
          >
            {state.q ? 'Clear search' : 'Show all'}
          </button>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              {columns.map((column) => {
                const sorted = state.sort === column.id
                return (
                  <th
                    key={column.id}
                    scope="col"
                    className={column.align === 'right' ? 'right' : undefined}
                    aria-sort={sorted ? (state.desc ? 'descending' : 'ascending') : 'none'}
                  >
                    <button
                      type="button"
                      className="th-button"
                      onClick={() => onStateChange(toggleSort(state, column.id))}
                    >
                      {column.header}
                      <span className="sort-mark" aria-hidden="true">
                        {sorted ? (state.desc ? '↓' : '↑') : ''}
                      </span>
                    </button>
                  </th>
                )
              })}
              {actions && (
                <th scope="col" className="right">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row: any) => {
              const record = row.original as T
              return (
                <tr key={rowKey(record)}>
                  {columns.map((column) => {
                    const value = byId.get(column.id)!.value(record)
                    return (
                      <td key={column.id} className={column.align === 'right' ? 'right' : undefined}>
                        {column.render ? column.render(record) : (value ?? '')}
                      </td>
                    )
                  })}
                  {actions && <td className="right row-actions">{actions(record)}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {pageCount > 1 && (
        <nav className="pager" aria-label="Pages">
          <button
            type="button"
            className="btn small"
            disabled={page <= 1}
            onClick={() => onStateChange({ ...state, page: page - 1 })}
          >
            Previous
          </button>
          <span className="num">
            Page {page} of {pageCount}
          </span>
          <button
            type="button"
            className="btn small"
            disabled={page >= pageCount}
            onClick={() => onStateChange({ ...state, page: page + 1 })}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  )
}
