import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { SearchBox } from './SearchBox'

type Answer = Record<'organizations' | 'contacts' | 'deals', { id: number; name: string; detail: string }[]>

const NOR: Answer = {
  organizations: [
    { id: 4, name: 'Nordic Freight', detail: 'Logistics' },
    { id: 5, name: 'Northwind Traders', detail: 'Wholesale' },
  ],
  contacts: [{ id: 7, name: 'Eleanor Voss', detail: 'Harbor Mills' }],
  deals: [{ id: 31, name: 'Northwind renewal', detail: 'Proposal' }],
}
const NOTHING: Answer = { organizations: [], contacts: [], deals: [] }

const answerWith = (answer: Answer) => new Response(JSON.stringify(answer))

/** The backend: each search is answered by `answer`, which is told what was asked for. */
function backend(answer: (q: string) => Promise<Response> | Response) {
  const fetch = vi.fn((url: string) => {
    const address = new URL(url, 'http://localhost')
    expect(address.pathname).toBe('/api/search')
    return Promise.resolve(answer(address.searchParams.get('q') ?? ''))
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

function Address() {
  return <p data-testid="address">{useLocation().pathname}</p>
}

function open() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/pipeline']}>
        <SearchBox />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const box = () => screen.getByRole('combobox', { name: 'Search organizations, contacts and deals' })
const list = () => screen.findByRole('listbox')
const optionNames = () => screen.getAllByRole('option').map((option) => option.textContent)
const marked = () => screen.getAllByRole('option').filter((option) => option.getAttribute('aria-selected') === 'true')

/** An answer that never comes: the backend is still working on it when the test ends. */
const never = () => new Promise<Response>(() => {})
/** An answer the test gives when it chooses to. */
function later() {
  let give: (response: Response) => void = () => {}
  const answer = new Promise<Response>((resolve) => (give = resolve))
  return { answer, give }
}
const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time))
const address = () => screen.getByTestId('address')

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('the box carries its hint and starts with no list', () => {
  backend(() => answerWith(NOR))
  open()
  expect(box()).toHaveAttribute('placeholder', 'Search organizations, contacts and deals')
  expect(box()).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
})

test('typing shows the results in groups: Organizations, Contacts, then Deals', async () => {
  const fetch = backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  const groups = within(await list()).getAllByRole('group')
  expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual(['Organizations', 'Contacts', 'Deals'])
  expect(within(groups[0]).getAllByRole('option')).toHaveLength(2)
  expect(within(groups[1]).getByRole('option')).toHaveTextContent('Eleanor Voss')
  expect(within(groups[1]).getByRole('option')).toHaveTextContent('Harbor Mills')
  expect(within(groups[2]).getByRole('option')).toHaveTextContent('Proposal')
  expect(box()).toHaveAttribute('aria-expanded', 'true')
  // One request, for the whole of what was typed, not one for each key.
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe('/api/search?q=nor')
})

test('a kind with no results is not listed', async () => {
  backend(() => answerWith({ ...NOR, contacts: [] }))
  open()
  await userEvent.type(box(), 'nor')
  const groups = within(await list()).getAllByRole('group')
  expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual(['Organizations', 'Deals'])
})

test('the part of a name that matches is in bold', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  const eleanor = within(await list()).getByRole('option', { name: /Eleanor Voss/ })
  expect(eleanor.querySelector('b')).toHaveTextContent(/^nor$/)
})

test('the first result is marked, and the arrow keys move the mark and stop at each end', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  const options = screen.getAllByRole('option')
  expect(marked()).toEqual([options[0]])
  expect(box()).toHaveAttribute('aria-activedescendant', options[0].id)

  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  expect(marked()).toEqual([options[2]])
  expect(box()).toHaveAttribute('aria-activedescendant', options[2].id)
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
  expect(marked()).toEqual([options[3]])
  await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}')
  expect(marked()).toEqual([options[0]])
  expect(box()).toHaveFocus()
})

test('Enter opens the marked result, closes the list and clears the box', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
  expect(screen.getByTestId('address')).toHaveTextContent('/contacts/7')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box()).toHaveValue('')
})

test('clicking a result opens it, closes the list and clears the box', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await userEvent.click(within(await list()).getByRole('option', { name: /Northwind renewal/ }))
  expect(screen.getByTestId('address')).toHaveTextContent('/deals/31')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box()).toHaveValue('')
})

test('Escape closes the list and keeps what was typed', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box()).toHaveValue('nor')
  expect(box()).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByTestId('address')).toHaveTextContent('/pipeline')
})

test('when nothing matches, the list reads "No matches."', async () => {
  backend(() => answerWith(NOTHING))
  open()
  await userEvent.type(box(), 'zzqx')
  expect(await screen.findByText('No matches.')).toBeInTheDocument()
  expect(screen.queryByRole('option')).not.toBeInTheDocument()
  // Enter has nothing to open.
  await userEvent.keyboard('{Enter}')
  expect(screen.getByTestId('address')).toHaveTextContent('/pipeline')
})

test('a box of only spaces asks the backend nothing', async () => {
  const fetch = backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), '   ')
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(fetch).not.toHaveBeenCalled()
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
})

test('an answer for an older search is ignored', async () => {
  let answerOlder: (response: Response) => void = () => {}
  const older = new Promise<Response>((resolve) => (answerOlder = resolve))
  const fetch = backend((q) => (q === 'no' ? older : answerWith({ ...NOTHING, deals: NOR.deals })))
  open()
  await userEvent.type(box(), 'no')
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
  await userEvent.type(box(), 'rthwind r')
  await list()
  expect(optionNames()).toEqual(['Northwind renewalProposal'])

  // The answer to "no" arrives late, after the answer to what is typed now.
  answerOlder(answerWith(NOR))
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(optionNames()).toEqual(['Northwind renewalProposal'])
})

test('a search the backend cannot answer says so in the list', async () => {
  backend(
    () => new Response(JSON.stringify({ detail: 'Something went wrong in Accountable. Try again.' }), { status: 500 }),
  )
  open()
  await userEvent.type(box(), 'nor')
  expect(await screen.findByText('Something went wrong in Accountable. Try again.')).toBeInTheDocument()
  expect(screen.queryByRole('option')).not.toBeInTheDocument()
})

test('what was typed reaches the backend whole, with &, #, + and % in it', async () => {
  const asked: string[] = []
  const fetch = backend((q) => {
    asked.push(q)
    return answerWith(NOTHING)
  })
  open()
  await userEvent.type(box(), 'R&D #1 + 50% off')
  await screen.findByText('No matches.')
  expect(asked).toEqual(['R&D #1 + 50% off'])
  expect(fetch.mock.calls[0][0]).toBe('/api/search?q=R%26D%20%231%20%2B%2050%25%20off')
})

test('the backend is asked 200 ms after the last key, not before', async () => {
  vi.useFakeTimers()
  const fetch = backend(() => answerWith(NOR))
  open()
  fireEvent.change(box(), { target: { value: 'no' } })
  await act(() => vi.advanceTimersByTimeAsync(150))
  // Another key starts the wait again.
  fireEvent.change(box(), { target: { value: 'nor' } })
  await act(() => vi.advanceTimersByTimeAsync(150))
  expect(fetch).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTimeAsync(50))
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe('/api/search?q=nor')
})

test('while the first answer is on its way, the list reads "Searching…"', async () => {
  const { answer, give } = later()
  backend(() => answer)
  open()
  await userEvent.type(box(), 'nor')
  expect(screen.getByText('Searching…')).toBeInTheDocument()
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(screen.queryByText('No matches.')).not.toBeInTheDocument()

  give(answerWith(NOR))
  await list()
  expect(screen.queryByText('Searching…')).not.toBeInTheDocument()
})

test('Enter and a click open nothing while the list is still the answer to an older search', async () => {
  backend((q) => (q === 'nor' ? answerWith(NOR) : never()))
  open()
  await userEvent.type(box(), 'nor')
  await list()

  // More is typed and Enter pressed at once, inside the wait: the list is still the answer to "nor".
  await userEvent.keyboard('thwind r{Enter}')
  expect(address()).toHaveTextContent('/pipeline')
  expect(box()).toHaveValue('northwind r')
  await userEvent.click(screen.getByRole('option', { name: /Nordic Freight/ }))
  expect(address()).toHaveTextContent('/pipeline')

  // The wait is over and the backend has been asked, but it has not answered yet.
  await pause(300)
  expect(screen.getByRole('option', { name: /Nordic Freight/ })).toBeInTheDocument()
  await userEvent.keyboard('{Enter}')
  await userEvent.click(screen.getByRole('option', { name: /Nordic Freight/ }))
  expect(address()).toHaveTextContent('/pipeline')
  expect(box()).toHaveValue('northwind r')
})

test('a different search typed over the old one shows none of the old list, and Enter opens nothing', async () => {
  backend((q) => (q === 'nor' ? answerWith(NOR) : never()))
  open()
  await userEvent.type(box(), 'nor')
  await list()

  await userEvent.keyboard('{Control>}a{/Control}glo{Enter}')
  expect(box()).toHaveValue('glo')
  expect(address()).toHaveTextContent('/pipeline')
  expect(screen.queryByRole('option')).not.toBeInTheDocument()
  expect(screen.getByText('Searching…')).toBeInTheDocument()
})

test('an old "No matches." does not stay over new text', async () => {
  backend((q) => (q === 'zz' ? answerWith(NOTHING) : never()))
  open()
  await userEvent.type(box(), 'zz')
  await screen.findByText('No matches.')
  await userEvent.keyboard('q')
  expect(screen.queryByText('No matches.')).not.toBeInTheDocument()
  expect(screen.getByText('Searching…')).toBeInTheDocument()
})

test('Escape before the first answer closes the box, and the answer does not open the list', async () => {
  const { answer, give } = later()
  const fetch = backend(() => answer)
  open()
  await userEvent.type(box(), 'nor')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByText('Searching…')).not.toBeInTheDocument()

  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
  give(answerWith(NOR))
  await pause(50)
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box()).toHaveValue('nor')
})

test('after Escape, a click on the box opens the list again', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  await userEvent.click(box())
  expect(screen.getByRole('listbox')).toBeInTheDocument()
})

test('a new answer marks its first result, wherever the mark was', async () => {
  const { answer, give } = later()
  backend((q) => (q === 'nor' ? answerWith(NOR) : answer))
  open()
  await userEvent.type(box(), 'nor')
  await list()

  // The old list stays while "nort" is on its way, and the mark is moved in it.
  await userEvent.keyboard('t{ArrowDown}')
  expect(marked()).toEqual([screen.getAllByRole('option')[1]])
  await pause(250)
  expect(marked()).toEqual([screen.getAllByRole('option')[1]])

  give(answerWith({ organizations: [NOR.organizations[1]], contacts: [], deals: NOR.deals }))
  await waitFor(() => expect(optionNames()).toEqual(['Northwind TradersWholesale', 'Northwind renewalProposal']))
  expect(marked()).toEqual([screen.getAllByRole('option')[0]])
})

test('the marked result is brought into view when an arrow key moves the mark', async () => {
  const scrollIntoView = vi.fn()
  // jsdom has no scrollIntoView of its own.
  Object.defineProperty(Element.prototype, 'scrollIntoView', { value: scrollIntoView, configurable: true })
  try {
    backend(() => answerWith(NOR))
    open()
    await userEvent.type(box(), 'nor')
    await list()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    const options = screen.getAllByRole('option')
    expect(scrollIntoView.mock.contexts).toEqual([options[1], options[2]])
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest' })
  } finally {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  }
})

/** The part of the list that scrolls on a short window: the surface round the listbox. */
const scroller = async () => (await list()).parentElement!

test('an arrow key that brings the mark back to the first result scrolls the list to its top', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  const surface = await scroller()
  await userEvent.keyboard('{ArrowDown}')
  // As on a short window, where moving down has scrolled the first heading out of view.
  surface.scrollTop = 60
  await userEvent.keyboard('{ArrowUp}')
  expect(marked()).toEqual([screen.getAllByRole('option')[0]])
  expect(surface.scrollTop).toBe(0)
})

test('a new answer scrolls the list to its top, where its first result is marked', async () => {
  const { answer, give } = later()
  backend((q) => (q === 'nor' ? answerWith(NOR) : answer))
  open()
  await userEvent.type(box(), 'nor')
  const surface = await scroller()
  await userEvent.keyboard('t{ArrowDown}{ArrowDown}')
  surface.scrollTop = 60

  give(answerWith({ organizations: [NOR.organizations[1]], contacts: [], deals: NOR.deals }))
  await waitFor(() => expect(optionNames()).toEqual(['Northwind TradersWholesale', 'Northwind renewalProposal']))
  expect(marked()).toEqual([screen.getAllByRole('option')[0]])
  expect((await scroller()).scrollTop).toBe(0)
})

test('typing more puts the mark on the first result and scrolls the list to its top', async () => {
  backend((q) => (q === 'nor' ? answerWith(NOR) : never()))
  open()
  await userEvent.type(box(), 'nor')
  const surface = await scroller()
  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  surface.scrollTop = 60
  // The old list stays on screen while "nort" is on its way.
  await userEvent.keyboard('t')
  expect(marked()).toEqual([screen.getAllByRole('option')[0]])
  expect((await scroller()).scrollTop).toBe(0)
})

test('moving the mouse over a result marks it', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  const options = screen.getAllByRole('option')
  await userEvent.hover(options[2])
  expect(marked()).toEqual([options[2]])
  expect(box()).toHaveAttribute('aria-activedescendant', options[2].id)
  // The keyboard carries on from where the mouse left the mark.
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(address()).toHaveTextContent('/deals/31')
})

test('leaving the box closes the list and keeps what was typed, and coming back opens it', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  await userEvent.tab()
  expect(box()).not.toHaveFocus()
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box()).toHaveValue('nor')
  await userEvent.tab({ shift: true })
  expect(box()).toHaveFocus()
  expect(screen.getByRole('listbox')).toBeInTheDocument()
})

test('Enter that ends a word being composed opens nothing', async () => {
  backend(() => answerWith(NOR))
  open()
  await userEvent.type(box(), 'nor')
  await list()
  fireEvent.keyDown(box(), { key: 'Enter', isComposing: true })
  expect(address()).toHaveTextContent('/pipeline')
  expect(box()).toHaveValue('nor')
})

test('"No matches." and an error are said aloud, from a region that is there from the start', async () => {
  let fail = false
  backend(() =>
    fail
      ? new Response(JSON.stringify({ detail: 'Something went wrong in Accountable. Try again.' }), { status: 500 })
      : answerWith(NOTHING),
  )
  open()
  const said = screen.getByRole('search').querySelector('[aria-live="polite"]')
  expect(said).toBeInTheDocument()
  expect(said).toBeEmptyDOMElement()

  await userEvent.type(box(), 'zzqx')
  await waitFor(() => expect(said).toHaveTextContent(/^No matches\.$/))

  fail = true
  await userEvent.keyboard('{Control>}a{/Control}glo')
  await waitFor(() => expect(said).toHaveTextContent(/^Something went wrong in Accountable\. Try again\.$/))
  // A list of results is not read out by the region: the box names the marked one itself.
  fail = false
})
