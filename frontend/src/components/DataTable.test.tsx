import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { defaultTableState, type TableState } from '../lib/tableState'
import { DataTable, type Column } from './DataTable'

type Row = { id: number; name: string; city: string | null; value: number; due: string }

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', value: (row) => row.name },
  { id: 'city', header: 'City', value: (row) => row.city },
  { id: 'value', header: 'Value', value: (row) => row.value, render: (row) => `USD ${row.value}`, searchable: false },
  { id: 'due', header: 'Due', value: (row) => row.due, searchable: false },
]

const few: Row[] = [
  { id: 1, name: 'Alder', city: 'Leeds', value: 9000, due: '2026-12-07' },
  { id: 2, name: 'birch', city: 'York', value: 10000, due: '2026-02-01' },
  { id: 3, name: 'Cedar', city: null, value: 800, due: '2027-01-15' },
]

function Harness({ rows, start }: { rows: Row[]; start?: Partial<TableState> }) {
  const [state, setState] = useState<TableState>({ ...defaultTableState({ sort: 'name' }), ...start })
  return (
    <DataTable
      rows={rows}
      total={rows.length}
      columns={columns}
      state={state}
      onStateChange={setState}
      noun="things"
      rowKey={(row) => row.id}
    />
  )
}

function names(): string[] {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent ?? '')
}

test('search narrows the rows, ignoring case, and says how many match', async () => {
  render(<Harness rows={few} />)
  expect(screen.getByRole('status')).toHaveTextContent('3 things')
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search things' }), 'BIR')
  expect(names()).toEqual(['birch'])
  expect(screen.getByRole('status')).toHaveTextContent('1 of 3 things')
})

test('search matches any text column, but not numbers', async () => {
  render(<Harness rows={few} />)
  const box = screen.getByRole('searchbox')
  await userEvent.type(box, 'york')
  expect(names()).toEqual(['birch'])
  await userEvent.clear(box)
  await userEvent.type(box, '9000')
  expect(screen.getByText('No things match "9000".')).toBeInTheDocument()
})

test('when nothing matches it says so and offers to clear the search', async () => {
  render(<Harness rows={few} />)
  await userEvent.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByText('No things match "zzz".')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(names()).toHaveLength(3)
})

test('text sorts without regard to case, and a second click reverses it', async () => {
  render(<Harness rows={few} />)
  expect(names()).toEqual(['Alder', 'birch', 'Cedar'])
  const heading = screen.getByRole('columnheader', { name: /Name/ })
  expect(heading).toHaveAttribute('aria-sort', 'ascending')
  await userEvent.click(within(heading).getByRole('button'))
  expect(names()).toEqual(['Cedar', 'birch', 'Alder'])
  expect(heading).toHaveAttribute('aria-sort', 'descending')
})

test('money sorts by value, not as text', async () => {
  render(<Harness rows={few} />)
  await userEvent.click(screen.getByRole('button', { name: /Value/ }))
  // As text, 10000 would come before 800 and 9000.
  expect(names()).toEqual(['Cedar', 'Alder', 'birch'])
})

test('dates sort by value', async () => {
  render(<Harness rows={few} />)
  await userEvent.click(screen.getByRole('button', { name: /Due/ }))
  expect(names()).toEqual(['birch', 'Alder', 'Cedar'])
})

test('an empty value sorts last', async () => {
  render(<Harness rows={few} />)
  await userEvent.click(screen.getByRole('button', { name: /City/ }))
  expect(names()).toEqual(['Alder', 'birch', 'Cedar'])
})

test('25 rows a page, with the rest on the next', async () => {
  const many: Row[] = Array.from({ length: 60 }, (_, index) => ({
    id: index,
    name: `Item ${String(index + 1).padStart(2, '0')}`,
    city: 'X',
    value: index,
    due: '2026-01-01',
  }))
  render(<Harness rows={many} />)
  expect(names()).toHaveLength(25)
  expect(names()[0]).toBe('Item 01')
  expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(names()[0]).toBe('Item 26')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(names()).toHaveLength(10)
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
})

test('searching goes back to the first page', async () => {
  const many: Row[] = Array.from({ length: 60 }, (_, index) => ({
    id: index,
    name: `Item ${index + 1}`,
    city: 'X',
    value: index,
    due: '2026-01-01',
  }))
  render(<Harness rows={many} start={{ page: 3 }} />)
  await userEvent.type(screen.getByRole('searchbox'), 'Item 1')
  expect(names()).toHaveLength(11)
})

test('a page past the end shows the last page', () => {
  render(<Harness rows={few} start={{ page: 9 }} />)
  expect(names()).toHaveLength(3)
})
