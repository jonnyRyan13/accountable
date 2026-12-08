import { formatDate } from '../lib/dates'

type Props = { deal: { close_date: string; is_late: boolean } }

/** A deal's close date. A late deal has a "Late" tag and its date in Raspberry (DEALS-1). */
export function CloseDate({ deal }: Props) {
  return (
    <span className="close-date">
      <span className={`num${deal.is_late ? ' late-date' : ''}`}>{formatDate(deal.close_date)}</span>
      {deal.is_late && <span className="tag late">Late</span>}
    </span>
  )
}
