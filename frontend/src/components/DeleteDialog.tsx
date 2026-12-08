// Deleting asks first (DEL-4 to DEL-6). For an organization, contact or deal the dialog fetches
// the delete preview and says how many linked records go too. An activity has no linked records.

import * as Dialog from '@radix-ui/react-dialog'
import { useRef, useState } from 'react'
import { useDeletePreview, useDeleteRecord } from '../api/hooks'
import type { DeletePreview, RecordKind } from '../api/types'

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

type Props = {
  kind: RecordKind | 'activities'
  id: number
  /** What the record is called in the dialog, such as its name or "this activity". */
  name: string
  onClose: () => void
  onDeleted?: () => void
}

export function DeleteDialog({ kind, id, name, onClose, onDeleted }: Props) {
  const cancel = useRef<HTMLButtonElement>(null)
  const hasLinks = kind !== 'activities'
  const preview = useDeletePreview(hasLinks ? kind : 'deals', id, hasLinks)
  const remove = useDeleteRecord(kind)
  const [failed, setFailed] = useState<string | null>(null)

  const sentence = preview.data ? linkedSentence(preview.data) : null
  const waiting = hasLinks && preview.isPending

  async function confirm() {
    setFailed(null)
    try {
      await remove.mutateAsync(id)
      onDeleted?.()
      onClose()
    } catch (error) {
      setFailed(error instanceof Error ? error.message : 'It could not be deleted.')
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog narrow"
          role="alertdialog"
          onOpenAutoFocus={(event) => {
            // The safe choice has the focus (DEL-5).
            event.preventDefault()
            cancel.current?.focus()
          }}
        >
          <Dialog.Title className="dialog-title">Delete {name}?</Dialog.Title>
          <Dialog.Description asChild>
            <div className="dialog-body">
              {waiting && <p>Checking what else this deletes…</p>}
              {sentence && <p className="delete-also">{sentence}</p>}
              {preview.error && <p>The linked records couldn't be counted. Deleting removes them too.</p>}
              <p>This can't be undone.</p>
              {failed && (
                <p className="form-error" role="alert">
                  {failed}
                </p>
              )}
            </div>
          </Dialog.Description>
          <div className="dialog-actions">
            <button type="button" className="btn" ref={cancel} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn danger" disabled={waiting || remove.isPending} onClick={confirm}>
              Delete
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
