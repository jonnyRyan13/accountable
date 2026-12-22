import { expect, test } from 'vitest'
import { addedBy, initials, movedBy, personOrSample } from './who'

test('a new record reads who added it and when', () => {
  expect(
    addedBy({
      created_at: '2026-12-07T09:15:00',
      created_by_name: 'Dana Okafor',
      updated_at: null,
      updated_by_name: null,
    }),
  ).toBe('Added by Dana Okafor on 7 Dec 2026')
})

test('an edited record adds who last changed it and when', () => {
  expect(
    addedBy({
      created_at: '2026-12-07T09:15:00',
      created_by_name: 'Dana Okafor',
      updated_at: '2026-12-09T16:40:00',
      updated_by_name: 'Sam Rivera',
    }),
  ).toBe('Added by Dana Okafor on 7 Dec 2026, last changed by Sam Rivera on 9 Dec 2026')
})

test('a record with nobody recorded reads "Sample data"', () => {
  expect(
    addedBy({ created_at: '2026-12-07T09:15:00', created_by_name: null, updated_at: null, updated_by_name: null }),
  ).toBe('Sample data')
})

test('a record from before the API sent who reads "Sample data"', () => {
  expect(addedBy({ created_at: '2026-12-07T09:15:00' })).toBe('Sample data')
  expect(addedBy({})).toBe('Sample data')
})

test('sample data that has been edited still says who changed it', () => {
  expect(
    addedBy({
      created_at: '2026-12-01T08:00:00',
      created_by_name: null,
      updated_at: '2026-12-09T16:40:00',
      updated_by_name: 'Sam Rivera',
    }),
  ).toBe('Sample data, last changed by Sam Rivera on 9 Dec 2026')
})

test('a person is shown by the text the API sends, or "Sample data" when there is nobody', () => {
  expect(personOrSample('Dana Okafor')).toBe('Dana Okafor')
  expect(personOrSample('sam@accountable.example')).toBe('sam@accountable.example')
  expect(personOrSample(null)).toBe('Sample data')
  expect(personOrSample(undefined)).toBe('Sample data')
})

test('a stage change names who made it, and nobody when it is from the sample data', () => {
  expect(movedBy('Proposal', 'Negotiation', 'Dana Okafor')).toBe('Moved from Proposal to Negotiation by Dana Okafor')
  expect(movedBy('Proposal', 'Negotiation', null)).toBe('Moved from Proposal to Negotiation')
  expect(movedBy('Proposal', 'Negotiation', undefined)).toBe('Moved from Proposal to Negotiation')
})

test('initials are the first letters of the first and last words of a name', () => {
  expect(initials('Dana Okafor')).toBe('DO')
  expect(initials('Dana')).toBe('D')
  expect(initials('Mary Jane Smith')).toBe('MS')
  expect(initials('dana okafor')).toBe('DO')
})

test('initials are the first two letters of an email', () => {
  expect(initials('sam@accountable.example')).toBe('SA')
})
