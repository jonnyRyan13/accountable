import { useSaveRecord } from '../api/hooks'
import type { Organization } from '../api/types'
import { FormDialog, SelectField, TextAreaField, TextField } from '../components/FormDialog'
import { useForm } from '../components/useForm'
import { INDUSTRIES } from '../lib/stages'

type Props = {
  /** The organization to edit; leave out to add one. */
  organization?: Organization
  onClose: () => void
  onSaved?: (saved: Organization) => void
}

export function OrganizationForm({ organization, onClose, onSaved }: Props) {
  const save = useSaveRecord<Organization>('organizations')
  const form = useForm({
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  })

  async function submit() {
    let saved: Organization | undefined
    const ok = await form.submit(
      (values): Record<string, string> => (values.name.trim() ? {} : { name: 'Enter a name.' }),
      async (values) => {
        saved = await save.mutateAsync({ id: organization?.id, values })
      },
    )
    if (ok) {
      if (saved) onSaved?.(saved)
      onClose()
    }
  }

  return (
    <FormDialog
      title={organization ? 'Edit organization' : 'Add organization'}
      submitLabel={organization ? 'Save' : 'Add organization'}
      saving={form.saving}
      formError={form.formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={form.values.name}
        onChange={(v) => form.set('name', v)}
        error={form.errors.name}
        autoFocus
      />
      <TextField
        label="Website"
        optional
        value={form.values.website}
        onChange={(v) => form.set('website', v)}
        error={form.errors.website}
        placeholder="company.com"
      />
      <SelectField
        label="Industry"
        optional
        value={form.values.industry}
        onChange={(v) => form.set('industry', v)}
        options={INDUSTRIES.map((industry) => ({ value: industry, label: industry }))}
        noneLabel="No industry"
        error={form.errors.industry}
      />
      <TextAreaField
        label="Notes"
        optional
        value={form.values.notes}
        onChange={(v) => form.set('notes', v)}
        error={form.errors.notes}
      />
    </FormDialog>
  )
}
