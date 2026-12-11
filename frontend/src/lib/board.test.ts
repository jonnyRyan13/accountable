import { expect, test } from 'vitest'
import type { Deal } from '../api/types'
import {
  atStage,
  columnOf,
  emptyBoard,
  expectedRevenue,
  figures,
  moveCard,
  openFigures,
  placeCard,
  type Board,
} from './board'
import type { Stage } from './stages'

const today = '2026-12-08'

function deal(id: number, stage: Stage, value: number, probability: number, more: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Org',
    contact_id: null,
    contact_name: null,
    contact_organization_id: null,
    contact_organization_name: null,
    stage,
    value,
    probability,
    expected_close_date: '2027-01-15',
    closed_on: null,
    stage_before_close: null,
    position: 0,
    created_at: '2026-11-01T09:00:00',
    close_date: '2027-01-15',
    is_open: true,
    is_late: false,
    ...more,
  }
}

function sample(): Board {
  return {
    ...emptyBoard(),
    New: [deal(1, 'New', 10000, 10), deal(2, 'New', 5000, 40)],
    Qualified: [deal(3, 'Qualified', 20000, 25)],
    Proposal: [deal(4, 'Proposal', 8000, 50)],
    Won: [
      deal(5, 'Won', 30000, 100, {
        is_open: false,
        closed_on: '2026-12-01',
        close_date: '2026-12-01',
        stage_before_close: 'Negotiation',
      }),
    ],
  }
}

test('a column shows its count, total value and expected revenue', () => {
  expect(figures(sample().New)).toEqual({ count: 2, value: 15000, expected: 3000 })
  expect(figures([])).toEqual({ count: 0, value: 0, expected: 0 })
})

test('expected revenue is rounded once for the total, halves up', () => {
  const three = [deal(1, 'New', 5, 50), deal(2, 'New', 5, 50), deal(3, 'New', 5, 50)]
  expect(expectedRevenue(three)).toBe(8)
  expect(expectedRevenue([deal(1, 'New', 5, 50)])).toBe(3)
})

test('the board figures cover the open stages only', () => {
  // 1,000 + 2,000 + 5,000 + 4,000
  expect(openFigures(sample())).toEqual({ count: 4, value: 43000, expected: 12000 })
})

test('moving a card to another open column changes both columns and the board at once', () => {
  const board = moveCard(sample(), 2, 'Proposal', 0, today)
  expect(board.New.map((d) => d.id)).toEqual([1])
  expect(board.Proposal.map((d) => d.id)).toEqual([2, 4])
  // The moved deal takes Proposal's usual 50%.
  expect(board.Proposal[0]).toMatchObject({ stage: 'Proposal', probability: 50 })
  expect(figures(board.New)).toEqual({ count: 1, value: 10000, expected: 1000 })
  expect(figures(board.Proposal)).toEqual({ count: 2, value: 13000, expected: 6500 })
  // Open value is unchanged; expected revenue rises by 5,000 x (50% - 40%).
  expect(openFigures(board)).toEqual({ count: 4, value: 43000, expected: 12500 })
})

test('moving a card to Won takes it out of the open figures and closes it today', () => {
  const board = moveCard(sample(), 3, 'Won', 0, today)
  expect(openFigures(board)).toEqual({ count: 3, value: 23000, expected: 7000 })
  expect(board.Won.map((d) => d.id)).toEqual([3, 5])
  expect(board.Won[0]).toMatchObject({
    stage: 'Won',
    probability: 100,
    is_open: false,
    closed_on: today,
    close_date: today,
    stage_before_close: 'Qualified',
    expected_close_date: '2027-01-15',
    is_late: false,
  })
  expect(figures(board.Won).value).toBe(50000)
})

test('moving a card to Lost sets its probability to zero', () => {
  const board = moveCard(sample(), 4, 'Lost', 0, today)
  expect(board.Lost[0]).toMatchObject({
    stage: 'Lost',
    probability: 0,
    closed_on: today,
    stage_before_close: 'Proposal',
  })
  expect(openFigures(board).count).toBe(3)
})

test('dragging a won deal back to an open stage reopens it with its earlier expected date', () => {
  const board = moveCard(sample(), 5, 'Negotiation', 0, today)
  expect(board.Negotiation[0]).toMatchObject({
    stage: 'Negotiation',
    probability: 75,
    is_open: true,
    closed_on: null,
    stage_before_close: null,
    close_date: '2027-01-15',
  })
  expect(openFigures(board)).toEqual({ count: 5, value: 73000, expected: 34500 })
})

test('a reopened deal whose expected date has passed is late', () => {
  const stale = deal(9, 'Lost', 100, 0, { is_open: false, closed_on: '2026-12-01', expected_close_date: '2026-11-20' })
  expect(atStage(stale, 'New', today).is_late).toBe(true)
})

test('a move within a column changes the order and nothing else', () => {
  const start = sample()
  const board = moveCard(start, 1, 'New', 1, today)
  expect(board.New.map((d) => d.id)).toEqual([2, 1])
  expect(board.New[1]).toBe(start.New[0])
  expect(openFigures(board)).toEqual(openFigures(start))
})

test('a card can be dropped at any place, and an index past the end goes last', () => {
  const start: Board = {
    ...sample(),
    Qualified: [deal(3, 'Qualified', 1, 25), deal(6, 'Qualified', 1, 25), deal(7, 'Qualified', 1, 25)],
  }
  expect(moveCard(start, 1, 'Qualified', 2, today).Qualified.map((d) => d.id)).toEqual([3, 6, 1, 7])
  expect(moveCard(start, 1, 'Qualified', 99, today).Qualified.map((d) => d.id)).toEqual([3, 6, 7, 1])
})

test('placing a card moves it without changing the deal, until it settles', () => {
  const placed = placeCard(sample(), 2, 'Proposal', 1)
  expect(columnOf(placed, 2)).toBe('Proposal')
  expect(placed.Proposal[1]).toMatchObject({ stage: 'New', probability: 40 })
})

test('the original board is left untouched', () => {
  const start = sample()
  moveCard(start, 2, 'Won', 0, today)
  expect(start.New.map((d) => d.id)).toEqual([1, 2])
  expect(start.Won.map((d) => d.id)).toEqual([5])
})
