import { useOrganizations, useSaveRecord } from '../api/hooks'
import type { Contact } from '../api/types'
import { FormDialog, SelectField, TextField } from '../components/FormDialog'
import { useForm } from '../components/useForm'
import { STATUSES } from '../lib/stages'

type Props = {
  /** The contact to edit; leave out to add one. */
  contact?: Contact
  /** For a new contact added from an organization's page: the organization, already set. */
  organizationId?: number
  onClose: () => void
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function ContactForm({ contact, organizationId, onClose }: Props) {
  const organizations = useOrganizations()
  const save = useSaveRecord<Contact>('contacts')
  const form = useForm({
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization_id: String(contact?.organization_id ?? organizationId ?? ''),
    status: contact?.status ?? 'Lead',
  })

  async function submit() {
    const ok = await form.submit(
      (values) => {
        const found: Record<string, string> = {}
        if (!values.name.trim()) found.name = 'Enter a name.'
        if (values.email.trim() && !EMAIL.test(values.email.trim())) {
          found.email = 'Enter an email address, such as name@company.com.'
        }
        return found
      },
      (values) =>
        save.mutateAsync({
          id: contact?.id,
          values: { ...values, organization_id: values.organization_id ? Number(values.organization_id) : null },
        }),
    )
    if (ok) onClose()
  }

  return (
    <FormDialog
      title={contact ? 'Edit contact' : 'Add contact'}
      submitLabel={contact ? 'Save' : 'Add contact'}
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
      <div className="field-row">
        <TextField
          label="Email"
          optional
          type="email"
          value={form.values.email}
          onChange={(v) => form.set('email', v)}
          error={form.errors.email}
        />
        <TextField
          label="Phone"
          optional
          type="tel"
          value={form.values.phone}
          onChange={(v) => form.set('phone', v)}
          error={form.errors.phone}
        />
      </div>
      <TextField
        label="Job title"
        optional
        value={form.values.job_title}
        onChange={(v) => form.set('job_title', v)}
        error={form.errors.job_title}
      />
      <div className="field-row">
        <SelectField
          label="Organization"
          optional
          value={form.values.organization_id}
          onChange={(v) => form.set('organization_id', v)}
          options={(organizations.data ?? []).map((org) => ({ value: String(org.id), label: org.name }))}
          noneLabel="No organization"
          error={form.errors.organization_id}
        />
        <SelectField
          label="Status"
          value={form.values.status}
          onChange={(v) => form.set('status', v as Contact['status'])}
          options={STATUSES.map((status) => ({ value: status, label: status }))}
          error={form.errors.status}
        />
      </div>
    </FormDialog>
  )
}
