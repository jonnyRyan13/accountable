// Logging an activity (TIME-2) and editing one (TIME-3). The same four fields either way:
// type, description, when, and an optional follow-up date.

import { useState, type FormEvent } from 'react'
import { useSaveRecord } from '../api/hooks'
import type { Activity } from '../api/types'
import { FormDialog, SelectField, TextAreaField, TextField } from '../components/FormDialog'
import { useForm } from '../components/useForm'
import { nowLocalInput } from '../lib/dates'
import { ACTIVITY_TYPES } from '../lib/stages'

type Values = { type: string; description: string; happened_at: string; follow_up_date: string }

function check(values: Values): Record<string, string> {
  const found: Record<string, string> = {}
  if (!values.description.trim()) found.description = 'Say what happened.'
  if (!values.happened_at) found.happened_at = 'Enter when it happened.'
  return found
}

type Form = ReturnType<typeof useForm<Values>>

function Fields({ form }: { form: Form }) {
  return (
    <>
      <TextAreaField
        label="What happened"
        rows={2}
        value={form.values.description}
        onChange={(v) => form.set('description', v)}
        error={form.errors.description}
      />
      <div className="activity-row">
        <SelectField
          label="Type"
          value={form.values.type}
          onChange={(v) => form.set('type', v)}
          options={ACTIVITY_TYPES.map((type) => ({ value: type, label: type }))}
          error={form.errors.type}
        />
        <TextField
          label="When"
          type="datetime-local"
          value={form.values.happened_at}
          onChange={(v) => form.set('happened_at', v)}
          error={form.errors.happened_at}
        />
        <TextField
          label="Follow up on"
          optional
          type="date"
          value={form.values.follow_up_date}
          onChange={(v) => form.set('follow_up_date', v)}
          error={form.errors.follow_up_date}
        />
      </div>
    </>
  )
}

/** The form at the top of a timeline. It logs against the contact or the deal whose page it is on. */
export function LogActivity({ target }: { target: { contact_id: number } | { deal_id: number } }) {
  const save = useSaveRecord<Activity>('activities')
  const [startedAt, setStartedAt] = useState(nowLocalInput)
  const form = useForm<Values>({ type: 'Note', description: '', happened_at: startedAt, follow_up_date: '' })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const ok = await form.submit(check, (values) =>
      save.mutateAsync({
        values: {
          ...target,
          type: values.type,
          description: values.description.trim(),
          // Left alone, "when" means now: the moment it is logged, not the moment the page opened.
          happened_at: values.happened_at === startedAt ? undefined : values.happened_at,
          follow_up_date: values.follow_up_date || null,
        },
      }),
    )
    if (ok) {
      const now = nowLocalInput()
      setStartedAt(now)
      form.set('description', '')
      form.set('follow_up_date', '')
      form.set('happened_at', now)
    }
  }

  return (
    <form className="log-activity" onSubmit={submit} noValidate aria-label="Log activity">
      <Fields form={form} />
      {form.formError && (
        <p className="form-error" role="alert">
          {form.formError}
        </p>
      )}
      <div className="log-actions">
        <button type="submit" className="btn primary" disabled={form.saving}>
          {form.saving ? 'Saving…' : 'Log activity'}
        </button>
      </div>
    </form>
  )
}

export function EditActivity({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const save = useSaveRecord<Activity>('activities')
  const form = useForm<Values>({
    type: activity.type,
    description: activity.description,
    happened_at: activity.happened_at.slice(0, 16),
    follow_up_date: activity.follow_up_date ?? '',
  })

  async function submit() {
    const ok = await form.submit(check, (values) =>
      save.mutateAsync({
        id: activity.id,
        values: {
          type: values.type,
          description: values.description.trim(),
          happened_at: values.happened_at,
          follow_up_date: values.follow_up_date || null,
        },
      }),
    )
    if (ok) onClose()
  }

  return (
    <FormDialog
      title="Edit activity"
      saving={form.saving}
      formError={form.formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <Fields form={form} />
    </FormDialog>
  )
}
