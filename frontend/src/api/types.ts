// The shapes the API returns. Dates are 2026-12-07; times are 2026-12-07T14:30:00.

import type { Stage } from '../lib/stages'

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  created_at: string
  contact_count: number
  open_deal_count: number
  open_value: number
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name?: string | null
  status: 'Lead' | 'Qualified' | 'Customer'
  created_at: string
}

export type Deal = {
  id: number
  name: string
  organization_id: number
  organization_name: string
  contact_id: number | null
  contact_name: string | null
  contact_organization_id: number | null
  contact_organization_name: string | null
  stage: Stage
  value: number
  probability: number
  expected_close_date: string
  closed_on: string | null
  stage_before_close: string | null
  position: number
  created_at: string
  /** The expected date while open, the closed-on date once Won or Lost. */
  close_date: string
  is_open: boolean
  is_late: boolean
}

export type FollowUpState = 'overdue' | 'coming_up' | 'later' | 'done' | null

export type Activity = {
  id: number
  type: 'Note' | 'Call' | 'Email'
  contact_id: number | null
  deal_id: number | null
  description: string
  happened_at: string
  follow_up_date: string | null
  done: boolean
  follow_up_state: FollowUpState
}

/**
 * Who added a record and who last changed it (WHO-1), as a record's page carries it. Each name
 * is the text to show: the person's name, or their email when they have no name. Nobody is
 * recorded on the sample data, and nothing is "last changed" until the first edit, so any of
 * these may be null. The tables' lists don't carry them at all, hence optional.
 */
export type Who = {
  created_at?: string | null
  created_by_name?: string | null
  updated_at?: string | null
  updated_by_name?: string | null
}

/** One line in a timeline: an activity, or a change of stage. Each names who, or nobody. */
export type TimelineEntry =
  | (Activity & { kind: 'activity'; when: string; deal_name: string | null; created_by_name?: string | null })
  | {
      kind: 'stage_change'
      id: number
      deal_id: number
      deal_name: string | null
      from_stage: string
      to_stage: string
      when: string
      changed_by_name?: string | null
    }

export type OrganizationDetail = Organization & Who & { contacts: Contact[]; deals: Deal[] }
export type ContactDetail = Contact & Who & { deals: Deal[]; timeline: TimelineEntry[] }
export type DealDetail = Deal & Who & { timeline: TimelineEntry[] }

export type DeletePreview = { name: string; contacts: number; deals: number; activities: number }

export type RecordKind = 'organizations' | 'contacts' | 'deals'

export type Undo = {
  stage: Stage
  index: number
  probability: number
  expected_close_date: string
  closed_on: string | null
  stage_before_close: string | null
  stage_change_id: number | null
}

export type MoveResult = { deal: Deal; undo: Undo }

/** What GET /api/pipeline returns: the cards by column, with the figures the server worked out. */
export type PipelineData = {
  open: { count: number; value: number; expected_revenue: number }
  columns: { stage: Stage; count: number; value: number; expected_revenue: number; deals: Deal[] }[]
  /** Won and Lost: the deals closed in the last 30 days, and how many older ones there are. */
  closed: { stage: Stage; count: number; value: number; older_count: number; deals: Deal[] }[]
}

type Named = { contact_name: string | null; deal_name: string | null }

/** A follow-up on the dashboard: the activity, with the name of the contact or deal it belongs to. */
export type FollowUp = Activity & Named

/** A line of recent activity on the dashboard. */
export type RecentEntry =
  | (Activity & Named & { kind: 'activity'; when: string })
  | (Named & {
      kind: 'stage_change'
      id: number
      deal_id: number
      contact_id: null
      from_stage: string
      to_stage: string
      when: string
    })

/** What GET /api/dashboard returns: every figure on the dashboard. */
export type DashboardData = {
  today: string
  figures: {
    revenue_won: number
    revenue_won_last_month: number
    deals_won: number
    deals_won_last_month: number
    open_value: number
    expected_revenue: number
    open_count: number
  }
  /** Six months, oldest first; month is 2026-12. */
  months: { month: string; revenue_won: number; deals_won: number; deals_lost: number }[]
  funnel: { stage: string; value: number }[]
  /** The percentage of the value entering the pipeline that is won; null when nothing has entered. */
  win_share: number | null
  follow_ups: { overdue: number; coming_up: number; items: FollowUp[] }
  recent: RecentEntry[]
}
