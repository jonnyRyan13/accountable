import { todayIso } from './dates'
import { isOpenStage } from './stages'

/** DEAL-5: an open deal is late when its expected close date is before today. */
export function isLate(
  deal: { stage: string; expected_close_date: string },
  today: string = todayIso(),
): boolean {
  return isOpenStage(deal.stage) && deal.expected_close_date < today
}

/** DEAL-3: the expected date while open, the closed-on date once Won or Lost. */
export function closeDate(deal: { stage: string; expected_close_date: string; closed_on: string | null }): string {
  return isOpenStage(deal.stage) ? deal.expected_close_date : (deal.closed_on ?? deal.expected_close_date)
}

/** ACT-1, as the timeline needs it: is this follow-up overdue? */
export function isOverdue(
  followUp: { follow_up_date: string | null; done: boolean },
  today: string = todayIso(),
): boolean {
  return followUp.follow_up_date !== null && !followUp.done && followUp.follow_up_date < today
}
