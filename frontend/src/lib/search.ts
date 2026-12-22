// The small sums behind the top bar's search list (SEARCH-3, SEARCH-5).

/** A name in three parts: the part that matches what was typed, and what is either side of it. */
export type SplitName = { before: string; match: string; after: string }

/** A text as its letters, each with the accent marks that follow it. */
const letters = (text: string): string[] => text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? []

/** A letter as it is compared: in lower case, with an accent stored one way however it was typed. */
const folded = (letter: string): string => letter.normalize('NFC').toLowerCase()

/**
 * Split a name round the first place it holds what was typed. Case is ignored, and so is how an
 * accent is stored, as the backend ignores them (SEARCH-2). No match leaves the name whole.
 *
 * The backend decides what matches. It can match where this cannot show it: "strasse" in "Straße"
 * covers half a letter. Such a name is also left whole, with no bold.
 */
export function splitName(name: string, typed: string): SplitName {
  const whole = { before: name, match: '', after: '' }
  const want = letters(typed).map(folded).join('')
  if (want === '') return whole

  // Folding can change a letter's length ("İ" becomes two characters), so each letter's place is
  // kept twice: where it starts in the name, and where it starts in the folded name.
  const parts = letters(name)
  let compared = ''
  let length = 0
  const places = new Map<number, number>()
  for (const part of parts) {
    places.set(compared.length, length)
    compared += folded(part)
    length += part.length
  }
  places.set(compared.length, length)

  for (let at = compared.indexOf(want); at !== -1; at = compared.indexOf(want, at + 1)) {
    const start = places.get(at)
    const end = places.get(at + want.length)
    // Only a match that starts and ends on whole letters can be shown.
    if (start !== undefined && end !== undefined) {
      return { before: name.slice(0, start), match: name.slice(start, end), after: name.slice(end) }
    }
  }
  return whole
}

/** Where the mark goes after an arrow key, in a list of `count` results. It stops at each end. */
export function moveMark(mark: number, count: number, direction: 'up' | 'down'): number {
  const next = direction === 'down' ? mark + 1 : mark - 1
  return Math.max(0, Math.min(next, count - 1))
}
