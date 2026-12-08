// The six stages. The backend owns the rules (backend/app/stages.py); the usual probabilities
// are repeated here only so the board can show the new figures the moment a card is dropped.

export const OPEN_STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation'] as const
export const CLOSED_STAGES = ['Won', 'Lost'] as const
export const STAGES = [...OPEN_STAGES, ...CLOSED_STAGES] as const

export type Stage = (typeof STAGES)[number]

export const USUAL_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
}

/** The fill color of each stage, as a CSS variable. A stage's name is always shown with it. */
export const STAGE_COLOR: Record<Stage, string> = {
  New: 'var(--cerulean)',
  Qualified: 'var(--marigold)',
  Proposal: 'var(--coral)',
  Negotiation: 'var(--slate)',
  Won: 'var(--green)',
  Lost: 'var(--raspberry)',
}

export function isOpenStage(stage: string): boolean {
  return (OPEN_STAGES as readonly string[]).includes(stage)
}

export const STATUSES = ['Lead', 'Qualified', 'Customer'] as const
export const ACTIVITY_TYPES = ['Note', 'Call', 'Email'] as const

export const INDUSTRIES = [
  'Education',
  'Financial services',
  'Food and drink',
  'Healthcare',
  'Hospitality',
  'Logistics',
  'Professional services',
  'Retail',
  'Technology',
  'Other',
] as const
