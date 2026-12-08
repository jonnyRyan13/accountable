// A table's search, sort, filter and page live in the address (TBL-6), so they survive a
// refresh and the back button. Values that match the table's defaults are left out of it.

export type TableState = {
  /** The search box. */
  q: string
  /** The id of the column sorted by. */
  sort: string
  /** True when the order is reversed. */
  desc: boolean
  /** The chosen filter, such as a status or a stage. */
  filter: string
  /** The page, from 1. */
  page: number
}

export type TableDefaults = { sort: string; desc?: boolean; filter?: string }

export const PAGE_SIZE = 25

export function defaultTableState(defaults: TableDefaults): TableState {
  return { q: '', sort: defaults.sort, desc: defaults.desc ?? false, filter: defaults.filter ?? 'All', page: 1 }
}

export function readTableState(params: URLSearchParams, defaults: TableDefaults): TableState {
  const base = defaultTableState(defaults)
  const sort = params.get('sort') ?? base.sort
  const dir = params.get('dir')
  const page = Number(params.get('page'))
  return {
    q: params.get('q') ?? '',
    sort,
    desc: dir === 'desc' ? true : dir === 'asc' ? false : sort === base.sort ? base.desc : false,
    filter: params.get('filter') ?? base.filter,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  }
}

export function writeTableState(state: TableState, defaults: TableDefaults): URLSearchParams {
  const base = defaultTableState(defaults)
  const params = new URLSearchParams()
  if (state.q) params.set('q', state.q)
  if (state.filter !== base.filter) params.set('filter', state.filter)
  if (state.sort !== base.sort || state.desc !== base.desc) {
    params.set('sort', state.sort)
    params.set('dir', state.desc ? 'desc' : 'asc')
  }
  if (state.page > 1) params.set('page', String(state.page))
  return params
}

/** Clicking a heading sorts by it; clicking it again reverses the order (TBL-2). */
export function toggleSort(state: TableState, column: string): TableState {
  const desc = state.sort === column ? !state.desc : false
  return { ...state, sort: column, desc, page: 1 }
}
