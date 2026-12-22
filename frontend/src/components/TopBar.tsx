import type { ReactNode } from 'react'
import { SearchBox } from './SearchBox'

/**
 * The bar above every page (NAV-4): the search box at its left end, and whatever it is given at
 * its right end. It has no fill of its own and no line under it.
 */
export function TopBar({ end }: { end?: ReactNode }) {
  return (
    <div className="topbar">
      <SearchBox />
      {end !== undefined && <div className="topbar-end">{end}</div>}
    </div>
  )
}
