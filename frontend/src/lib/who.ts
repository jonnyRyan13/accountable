// Who did what (WHO-2 to WHO-4): the "Added by" line on a record's page, the name on a
// timeline entry, and the initials on the menu button. A person arrives from the API already
// as the text to show: their name, or their email when they have no name.

import type { Who } from '../api/types'
import { formatDate } from './dates'

/** What stands in for a person when nobody is recorded, as on the sample data. */
export const SAMPLE_DATA = 'Sample data'

/** The person to show, or "Sample data" when nobody is recorded. */
export function personOrSample(name: string | null | undefined): string {
  return name?.trim() || SAMPLE_DATA
}

/**
 * The line under a record's details: "Added by Dana Okafor on 7 Dec 2026", and after the
 * first edit ", last changed by Sam Rivera on 9 Dec 2026". Nobody recorded reads "Sample data".
 */
export function addedBy(who: Who): string {
  const adder = who.created_by_name?.trim()
  const added = adder ? [`Added by ${adder}`, formatDate(who.created_at)].filter(Boolean).join(' on ') : SAMPLE_DATA

  const editor = who.updated_by_name?.trim()
  if (!editor || !who.updated_at) return added
  return `${added}, last changed by ${editor} on ${formatDate(who.updated_at)}`
}

/** A stage change's sentence. One from the sample data names nobody. */
export function movedBy(fromStage: string, toStage: string, name: string | null | undefined): string {
  const moved = `Moved from ${fromStage} to ${toStage}`
  const person = name?.trim()
  return person ? `${moved} by ${person}` : moved
}

/**
 * The letters on the menu button: the first letters of the first and last words of a name,
 * or the first two letters of an email.
 */
export function initials(nameOrEmail: string): string {
  const text = nameOrEmail.trim()
  if (text.includes('@')) return text.slice(0, 2).toUpperCase()
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const first = words[0]
  const last = words[words.length - 1]
  return (words.length === 1 ? first[0] : first[0] + last[0]).toUpperCase()
}
