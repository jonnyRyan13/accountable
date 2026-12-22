// The search across all records (SEARCH-2, SEARCH-3): the request and the shape of its answer.

import { useQuery } from '@tanstack/react-query'
import { api } from './client'

/** One record the search found. `detail` is an organization's industry, a contact's organization
    or a deal's stage, and is empty when the record has none. */
export type SearchResult = { id: number; name: string; detail: string }

/** The kinds of record the search looks through, in the order the list shows them. */
export const SEARCH_KINDS = ['organizations', 'contacts', 'deals'] as const
export type SearchKind = (typeof SEARCH_KINDS)[number]

/** What `GET /api/search` answers: at most five of each kind, in order of name. */
export type SearchAnswer = Record<SearchKind, SearchResult[]>

const searchKey = (q: string) => ['search', q] as const

/** Whether one search is the other still being typed: added to, or deleted from at its end. */
export function sameSearch(one: string, other: string): boolean {
  const [a, b] = [one.toLowerCase(), other.toLowerCase()]
  return a.startsWith(b) || b.startsWith(a)
}

/**
 * The records whose name holds `q`. A blank `q` asks the backend nothing. Each `q` has its own
 * answer, so a slow answer to an older search never takes the place of the current one.
 *
 * While the person is still typing the same search (adding to it, or deleting from its end), the
 * last answer stays on screen until the new one arrives, so the list doesn't blink at every pause.
 * `isPlaceholderData` says when that is what `data` holds. A different search starts from nothing.
 */
export function useSearch(q: string) {
  return useQuery({
    queryKey: searchKey(q),
    queryFn: () => api.get<SearchAnswer>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q !== '',
    placeholderData: (previous: SearchAnswer | undefined, previousQuery) => {
      const before = previousQuery?.queryKey[1]
      if (q === '' || typeof before !== 'string') return undefined
      return sameSearch(before, q) ? previous : undefined
    },
  })
}
