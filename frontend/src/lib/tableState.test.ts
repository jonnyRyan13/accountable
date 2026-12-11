import { expect, test } from 'vitest'
import { defaultTableState, readTableState, toggleSort, writeTableState } from './tableState'

const defaults = { sort: 'name' }
const dealDefaults = { sort: 'close_date', filter: 'All' }

test('an empty address gives the defaults', () => {
  expect(readTableState(new URLSearchParams(''), defaults)).toEqual({
    q: '',
    sort: 'name',
    desc: false,
    filter: 'All',
    page: 1,
  })
})

test('the defaults leave the address empty', () => {
  expect(writeTableState(defaultTableState(defaults), defaults).toString()).toBe('')
})

test('search, sort, filter and page go to the address and come back', () => {
  const state = { q: 'north wind', sort: 'value', desc: true, filter: 'Won', page: 3 }
  const params = writeTableState(state, dealDefaults)
  expect(params.get('q')).toBe('north wind')
  expect(params.get('sort')).toBe('value')
  expect(params.get('dir')).toBe('desc')
  expect(params.get('filter')).toBe('Won')
  expect(params.get('page')).toBe('3')
  expect(readTableState(new URLSearchParams(params.toString()), dealDefaults)).toEqual(state)
})

test('the default column reversed is kept in the address', () => {
  const state = { ...defaultTableState(defaults), desc: true }
  const params = writeTableState(state, defaults)
  expect(params.toString()).toBe('sort=name&dir=desc')
  expect(readTableState(params, defaults)).toEqual(state)
})

test('a default that starts reversed round-trips too', () => {
  const reversed = { sort: 'when', desc: true }
  expect(writeTableState(defaultTableState(reversed), reversed).toString()).toBe('')
  const ascending = { ...defaultTableState(reversed), desc: false }
  expect(readTableState(writeTableState(ascending, reversed), reversed)).toEqual(ascending)
})

test('a nonsense page falls back to the first', () => {
  expect(readTableState(new URLSearchParams('page=abc'), defaults).page).toBe(1)
  expect(readTableState(new URLSearchParams('page=0'), defaults).page).toBe(1)
  expect(readTableState(new URLSearchParams('page=2'), defaults).page).toBe(2)
})

test('clicking a heading sorts by it, and again reverses it, back on page one', () => {
  const start = { ...defaultTableState(defaults), page: 4 }
  const byValue = toggleSort(start, 'value')
  expect(byValue).toMatchObject({ sort: 'value', desc: false, page: 1 })
  expect(toggleSort(byValue, 'value')).toMatchObject({ sort: 'value', desc: true })
  expect(toggleSort(toggleSort(byValue, 'value'), 'value')).toMatchObject({ sort: 'value', desc: false })
})
