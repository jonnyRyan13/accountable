import type { DeletePreview } from '../api/types'

function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** "This also deletes 3 contacts, 2 deals and 14 activities." Kinds with none are left out. */
export function linkedSentence(preview: Pick<DeletePreview, 'contacts' | 'deals' | 'activities'>): string | null {
  const kinds = [
    preview.contacts > 0 && counted(preview.contacts, 'contact', 'contacts'),
    preview.deals > 0 && counted(preview.deals, 'deal', 'deals'),
    preview.activities > 0 && counted(preview.activities, 'activity', 'activities'),
  ].filter(Boolean) as string[]
  if (kinds.length === 0) return null
  const list = kinds.length === 1 ? kinds[0] : `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`
  return `This also deletes ${list}.`
}
