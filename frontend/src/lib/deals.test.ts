import { expect, test } from 'vitest'
import { closeDate, isLate, isOverdue } from './deals'

const today = '2026-12-08'

test('an open deal is late when its expected close date is before today', () => {
  expect(isLate({ stage: 'Proposal', expected_close_date: '2026-12-07' }, today)).toBe(true)
  expect(isLate({ stage: 'New', expected_close_date: '2026-11-01' }, today)).toBe(true)
})

test('a deal due today or later is not late', () => {
  expect(isLate({ stage: 'Proposal', expected_close_date: '2026-12-08' }, today)).toBe(false)
  expect(isLate({ stage: 'Negotiation', expected_close_date: '2027-01-03' }, today)).toBe(false)
})

test('a won or lost deal is never late', () => {
  expect(isLate({ stage: 'Won', expected_close_date: '2026-01-01' }, today)).toBe(false)
  expect(isLate({ stage: 'Lost', expected_close_date: '2026-01-01' }, today)).toBe(false)
})

test('the close date is the expected one while open and the closed-on date after', () => {
  expect(closeDate({ stage: 'Qualified', expected_close_date: '2027-01-15', closed_on: null })).toBe('2027-01-15')
  expect(closeDate({ stage: 'Won', expected_close_date: '2027-01-15', closed_on: '2026-12-08' })).toBe('2026-12-08')
})

test('a follow-up is overdue when its date has passed and it is not done', () => {
  expect(isOverdue({ follow_up_date: '2026-12-07', done: false }, today)).toBe(true)
  expect(isOverdue({ follow_up_date: '2026-12-08', done: false }, today)).toBe(false)
  expect(isOverdue({ follow_up_date: '2026-12-01', done: true }, today)).toBe(false)
  expect(isOverdue({ follow_up_date: null, done: false }, today)).toBe(false)
})
