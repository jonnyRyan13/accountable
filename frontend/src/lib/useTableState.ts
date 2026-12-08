import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { readTableState, writeTableState, type TableDefaults, type TableState } from './tableState'

/** A table's state, read from and written to the address. */
export function useTableState(defaults: TableDefaults): [TableState, (next: TableState) => void] {
  const [params, setParams] = useSearchParams()
  const { sort, desc, filter } = defaults
  const stable = useMemo(() => ({ sort, desc, filter }), [sort, desc, filter])
  const state = useMemo(() => readTableState(params, stable), [params, stable])
  const setState = useCallback(
    (next: TableState) => setParams(writeTableState(next, stable), { replace: true }),
    [setParams, stable],
  )
  return [state, setState]
}
