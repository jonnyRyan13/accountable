// The pipeline board's cards and figures. The figures are worked out here from the cards on
// screen, so they change the moment a card is dropped, without waiting for the server (PIPE-5).
// The backend works them out the same way (backend/app/rules/pipeline.py).

import type { Deal } from '../api/types'
import { isLate } from './deals'
import { isOpenStage, OPEN_STAGES, STAGES, USUAL_PROBABILITY, type Stage } from './stages'

/** The cards in each column, top to bottom. Won and Lost hold only the deals the board shows. */
export type Board = Record<Stage, Deal[]>

export type Figures = { count: number; value: number; expected: number }

export function emptyBoard(): Board {
  return Object.fromEntries(STAGES.map((stage) => [stage, []])) as unknown as Board
}

/** Each deal's value times its probability of close, added up, then rounded once (halves go up). */
export function expectedRevenue(deals: Pick<Deal, 'value' | 'probability'>[]): number {
  const hundredths = deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0)
  return Math.floor((hundredths + 50) / 100)
}

/** A column's count, total value and expected revenue. */
export function figures(deals: Pick<Deal, 'value' | 'probability'>[]): Figures {
  return {
    count: deals.length,
    value: deals.reduce((sum, deal) => sum + deal.value, 0),
    expected: expectedRevenue(deals),
  }
}

/** The figures for every deal still open. */
export function openFigures(board: Board): Figures {
  return figures(OPEN_STAGES.flatMap((stage) => board[stage]))
}

/** Which column a card is in. */
export function columnOf(board: Board, dealId: number): Stage | undefined {
  return STAGES.find((stage) => board[stage].some((deal) => deal.id === dealId))
}

/** A deal as it will be once it is at this stage, by the rules in DEAL-2 to DEAL-5. */
export function atStage(deal: Deal, stage: Stage, today: string): Deal {
  if (deal.stage === stage) return deal
  const open = isOpenStage(stage)
  const wasOpen = isOpenStage(deal.stage)
  const next: Deal = {
    ...deal,
    stage,
    probability: USUAL_PROBABILITY[stage],
    is_open: open,
    closed_on: open ? null : today,
    stage_before_close: open ? null : wasOpen ? deal.stage : deal.stage_before_close,
    close_date: open ? deal.expected_close_date : today,
  }
  next.is_late = isLate(next, today)
  return next
}

/** Take a card out of wherever it is and put it at a place in a column, without changing the deal. */
export function placeCard(board: Board, dealId: number, toStage: Stage, index: number): Board {
  const from = columnOf(board, dealId)
  if (!from) return board
  const deal = board[from].find((candidate) => candidate.id === dealId)!
  const next = { ...board, [from]: board[from].filter((candidate) => candidate.id !== dealId) }
  const target = [...next[toStage]]
  target.splice(Math.max(0, Math.min(index, target.length)), 0, deal)
  next[toStage] = target
  return next
}

/** After a drop: the card takes on the stage of the column it now sits in. */
export function settleCard(board: Board, dealId: number, today: string): Board {
  const stage = columnOf(board, dealId)
  if (!stage) return board
  return {
    ...board,
    [stage]: board[stage].map((deal) => (deal.id === dealId ? atStage(deal, stage, today) : deal)),
  }
}

/** A whole move: the card goes to a place in a column and takes on that column's stage. */
export function moveCard(board: Board, dealId: number, toStage: Stage, index: number, today: string): Board {
  return settleCard(placeCard(board, dealId, toStage, index), dealId, today)
}
