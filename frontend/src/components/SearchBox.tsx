import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { SEARCH_KINDS, sameSearch, useSearch, type SearchKind, type SearchResult } from '../api/search'
import { moveMark, splitName } from '../lib/search'
import { StageTag } from './StageTag'

const HINT = 'Search organizations, contacts and deals'
const HEADINGS: Record<SearchKind, string> = {
  organizations: 'Organizations',
  contacts: 'Contacts',
  deals: 'Deals',
}
/** How long after the last key the backend is asked. */
const PAUSE = 200

/** The value once it has stopped changing for `wait` milliseconds. */
function useSettled(value: string, wait: number): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return settled
}

/** A result's name, with the part that matches what was typed in bold (SEARCH-3). */
function Name({ name, typed }: { name: string; typed: string }) {
  const { before, match, after } = splitName(name, typed)
  return (
    <span>
      {before}
      {match !== '' && <b>{match}</b>}
      {after}
    </span>
  )
}

/**
 * The search box in the top bar and the list under it (SEARCH-1 to SEARCH-6): a combobox with a
 * listbox. Focus stays in the box; the arrow keys move a mark through the results.
 */
export function SearchBox() {
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState(false)
  const [mark, setMark] = useState(0)
  const navigate = useNavigate()
  const listId = useId()

  const wanted = typed.trim()
  const settled = useSettled(wanted, PAUSE)
  // An emptied box stops the search at once, without waiting for the pause.
  const search = useSearch(wanted === '' ? '' : settled)

  // The backend's word on what is typed now: not the answer to what was typed before the pause, and
  // not an older answer standing in for one still on its way. Only a current answer can be opened.
  const current =
    wanted !== '' && settled === wanted && !search.isPlaceholderData && (search.isError || search.data !== undefined)
  const failed = current && search.isError
  // An older answer stays on screen, to look at only, while the same search is still being typed.
  const answer = !search.isError && (current || sameSearch(settled, wanted)) ? search.data : undefined

  // A new answer starts with its first result marked (SEARCH-3).
  const [marksAnswer, setMarksAnswer] = useState(answer)
  if (marksAnswer !== answer) {
    setMarksAnswer(answer)
    setMark(0)
  }

  // The surface the list scrolls in on a short window. The first result sits under its group's
  // heading, so showing it means showing the very top of the list, heading and all.
  const listRef = useRef<HTMLDivElement>(null)
  const scrollToTop = () => {
    if (listRef.current) listRef.current.scrollTop = 0
  }
  // A new answer is read from its top, where its marked first result is.
  useEffect(scrollToTop, [answer])

  const groups = SEARCH_KINDS.map((kind) => ({ kind, results: answer?.[kind] ?? [] })).filter(
    (group) => group.results.length > 0,
  )
  const results = groups.flatMap((group) => group.results.map((result) => ({ kind: group.kind, result })))
  /** Where a result is in the whole list, counting through the groups above its own. */
  const placeOf = (kind: SearchKind, result: SearchResult) =>
    results.findIndex((entry) => entry.kind === kind && entry.result.id === result.id)
  const marked = Math.min(mark, results.length - 1)
  const showing = open && wanted !== ''
  const listed = showing && results.length > 0
  // What the list says in place of results. The backend's own words when the search failed.
  const note = !showing || listed || !current ? null : failed ? search.error.message : 'No matches.'
  const searching = showing && !listed && !current
  const optionId = (index: number) => `${listId}-${index}`

  function go(kind: SearchKind, result: SearchResult) {
    if (!current) return
    void navigate(`/${kind}/${result.id}`)
    setTyped('')
    setOpen(false)
    setMark(0)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // A key that belongs to a word being composed (an IME) is not for the list.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) setOpen(true)
      else if (listed) {
        const next = moveMark(marked, results.length, event.key === 'ArrowDown' ? 'down' : 'up')
        setMark(next)
        // On a short window the list is longer than the screen. jsdom has no scrollIntoView.
        if (next === 0) scrollToTop()
        else document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' })
      }
    } else if (event.key === 'Enter' && listed) {
      event.preventDefault()
      const { kind, result } = results[marked]
      go(kind, result)
    } else if (event.key === 'Escape' && showing) {
      event.preventDefault()
      setOpen(false)
    }
  }

  // Pressing the mouse on the list must not take focus from the box, or the list would close
  // before the click lands.
  const keepFocus = (event: MouseEvent) => event.preventDefault()

  return (
    <div className="top-search" role="search">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        type="text"
        role="combobox"
        aria-label={HINT}
        aria-autocomplete="list"
        aria-expanded={listed}
        aria-controls={listed ? listId : undefined}
        aria-activedescendant={listed ? optionId(marked) : undefined}
        placeholder={HINT}
        autoComplete="off"
        spellCheck={false}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value)
          setOpen(true)
          setMark(0)
          scrollToTop()
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        // A click on the box when it already has focus, after Escape, opens the list again.
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {listed && (
        <div className="top-search-list" ref={listRef} onMouseDown={keepFocus}>
          <div role="listbox" id={listId} aria-label="Search results" aria-busy={!current}>
            {groups.map((group) => (
              <div key={group.kind} role="group" aria-label={HEADINGS[group.kind]}>
                <div className="top-search-kind" aria-hidden="true">
                  {HEADINGS[group.kind]}
                </div>
                {group.results.map((result) => {
                  const at = placeOf(group.kind, result)
                  return (
                    <div
                      key={result.id}
                      id={optionId(at)}
                      role="option"
                      aria-selected={at === marked}
                      className="top-search-result"
                      onMouseMove={() => setMark(at)}
                      onClick={() => go(group.kind, result)}
                    >
                      <Name name={result.name} typed={wanted} />
                      {result.detail !== '' && (
                        <span className="top-search-detail">
                          {group.kind === 'deals' ? <StageTag stage={result.detail} /> : result.detail}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      {searching && (
        <div className="top-search-list" onMouseDown={keepFocus}>
          <p className="top-search-note">Searching…</p>
        </div>
      )}
      {/* Always here, so a screen reader hears "No matches." or an error when it arrives. Not
          role="status": a page has one of those already, the count under a table. */}
      <div aria-live="polite">
        {note !== null && (
          <div className="top-search-list" onMouseDown={keepFocus}>
            <p className="top-search-note">{note}</p>
          </div>
        )}
      </div>
    </div>
  )
}
