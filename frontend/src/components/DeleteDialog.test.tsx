import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { linkedSentence } from '../lib/linkedSentence'
import { DeleteDialog } from './DeleteDialog'

function answer(body: unknown, status = 200) {
  return Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status }))
}

function show(preview: object, onClose = () => {}, onDeleted = () => {}) {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === 'DELETE' ? answer(null, 204) : answer(preview),
  )
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <DeleteDialog kind="organizations" id={12} name="Northwind Traders" onClose={onClose} onDeleted={onDeleted} />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

test('it names the record and shows the counts', async () => {
  const fetchMock = show({ name: 'Northwind Traders', contacts: 3, deals: 2, activities: 14 })
  expect(screen.getByRole('alertdialog', { name: 'Delete Northwind Traders?' })).toBeInTheDocument()
  expect(await screen.findByText('This also deletes 3 contacts, 2 deals and 14 activities.')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith('/api/organizations/12/delete-preview', expect.anything())
})

test('kinds with none are left out', async () => {
  show({ name: 'Northwind Traders', contacts: 0, deals: 1, activities: 4 })
  expect(await screen.findByText('This also deletes 1 deal and 4 activities.')).toBeInTheDocument()
})

test('with nothing linked there is no sentence', async () => {
  show({ name: 'Northwind Traders', contacts: 0, deals: 0, activities: 0 })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled())
  expect(screen.queryByText(/This also deletes/)).not.toBeInTheDocument()
})

test('Cancel has the focus, and the confirm button reads Delete', async () => {
  show({ name: 'Northwind Traders', contacts: 1, deals: 0, activities: 0 })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus())
  expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
})

test('Escape cancels without deleting', async () => {
  const onClose = vi.fn()
  const fetchMock = show({ name: 'Northwind Traders', contacts: 1, deals: 0, activities: 0 }, onClose)
  await screen.findByText(/This also deletes/)
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalled()
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
})

test('Delete deletes, then closes', async () => {
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  const fetchMock = show({ name: 'Northwind Traders', contacts: 1, deals: 0, activities: 0 }, onClose, onDeleted)
  await screen.findByText(/This also deletes/)
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(onDeleted).toHaveBeenCalled())
  expect(onClose).toHaveBeenCalled()
  expect(fetchMock).toHaveBeenCalledWith('/api/organizations/12', expect.objectContaining({ method: 'DELETE' }))
})

test('the sentence handles one, two and three kinds', () => {
  expect(linkedSentence({ contacts: 0, deals: 0, activities: 0 })).toBeNull()
  expect(linkedSentence({ contacts: 1, deals: 0, activities: 0 })).toBe('This also deletes 1 contact.')
  expect(linkedSentence({ contacts: 2, deals: 0, activities: 1 })).toBe('This also deletes 2 contacts and 1 activity.')
  expect(linkedSentence({ contacts: 3, deals: 2, activities: 14 })).toBe(
    'This also deletes 3 contacts, 2 deals and 14 activities.',
  )
})
