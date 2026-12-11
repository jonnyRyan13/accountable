import { useContacts, useOrganizations, useSaveRecord } from '../api/hooks'
import type { Deal } from '../api/types'
import { FormDialog, SelectField, TextField } from '../components/FormDialog'
import { useForm } from '../components/useForm'
import { formatDate } from '../lib/dates'
import { isOpenStage, STAGES, USUAL_PROBABILITY, type Stage } from '../lib/stages'

type Props = {
  /** The deal to edit; leave out to add one. */
  deal?: Deal
  /** For a new deal: fields already set, such as the organization or the pipeline column's stage. */
  preset?: { organizationId?: number; contactId?: number; stage?: Stage }
  onClose: () => void
}

export function DealForm({ deal, preset, onClose }: Props) {
  const organizations = useOrganizations()
  const contacts = useContacts()
  const save = useSaveRecord<Deal>('deals')
  const startStage: Stage = deal?.stage ?? preset?.stage ?? 'New'
  const form = useForm({
    name: deal?.name ?? '',
    organization_id: String(deal?.organization_id ?? preset?.organizationId ?? ''),
    contact_id: String(deal?.contact_id ?? preset?.contactId ?? ''),
    stage: startStage as string,
    value: deal ? String(deal.value) : '',
    probability: String(deal?.probability ?? USUAL_PROBABILITY[startStage]),
    expected_close_date: deal?.expected_close_date ?? '',
  })
  const { values } = form
  const stage = values.stage as Stage
  const closed = !isOpenStage(stage)
  const stageChanged = deal !== undefined && stage !== deal.stage

  // The organization is picked first; the main contact is then one of its people (DEAL-6).
  const people = (contacts.data ?? []).filter(
    (contact) => values.organization_id !== '' && String(contact.organization_id) === values.organization_id,
  )

  function setOrganization(next: string) {
    form.set('organization_id', next)
    form.set('contact_id', '')
  }

  function setStage(next: string) {
    form.set('stage', next)
    // DEAL-2: a deal takes its stage's usual probability when the stage changes.
    const back = deal !== undefined && next === deal.stage
    form.set('probability', String(back ? deal.probability : USUAL_PROBABILITY[next as Stage]))
  }

  function check(current: typeof values) {
    const found: Record<string, string> = {}
    if (!current.name.trim()) found.name = 'Enter a name.'
    if (!current.organization_id) found.organization_id = 'Choose an organization.'
    if (current.value.trim() === '') found.value = 'Enter a value in US dollars.'
    else if (!/^\d+$/.test(current.value.trim())) found.value = 'Enter whole dollars, zero or more.'
    if (!/^\d+$/.test(current.probability.trim()) || Number(current.probability) > 100) {
      found.probability = 'Enter a whole number from 0 to 100.'
    }
    if (!current.expected_close_date) found.expected_close_date = 'Enter the date you expect it to close.'
    return found
  }

  async function submit() {
    const ok = await form.submit(check, (current) =>
      save.mutateAsync({
        id: deal?.id,
        values: {
          name: current.name,
          organization_id: Number(current.organization_id),
          contact_id: current.contact_id ? Number(current.contact_id) : null,
          stage: current.stage,
          value: Number(current.value),
          probability: Number(current.probability),
          expected_close_date: current.expected_close_date,
        },
      }),
    )
    if (ok) onClose()
  }

  const probabilityHint = closed
    ? 'Set by the stage. A won or lost deal keeps it.'
    : stageChanged
      ? `Moving to ${stage} sets its usual ${USUAL_PROBABILITY[stage]}%.`
      : undefined
  const dateHint =
    closed && deal?.closed_on && !stageChanged
      ? `Closed on ${formatDate(deal.closed_on)}. This date comes back if the deal is reopened.`
      : closed
        ? 'The close date becomes the day the deal closed.'
        : undefined

  return (
    <FormDialog
      title={deal ? 'Edit deal' : 'Add deal'}
      submitLabel={deal ? 'Save' : 'Add deal'}
      saving={form.saving}
      formError={form.formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={values.name}
        onChange={(v) => form.set('name', v)}
        error={form.errors.name}
        autoFocus
      />
      <div className="field-row">
        <SelectField
          label="Organization"
          value={values.organization_id}
          onChange={setOrganization}
          options={(organizations.data ?? []).map((org) => ({ value: String(org.id), label: org.name }))}
          placeholder="Choose an organization"
          error={form.errors.organization_id}
        />
        <SelectField
          label="Main contact"
          optional
          value={values.contact_id}
          onChange={(v) => form.set('contact_id', v)}
          options={people.map((contact) => ({ value: String(contact.id), label: contact.name }))}
          noneLabel="No main contact"
          disabled={!values.organization_id}
          hint={
            !values.organization_id
              ? 'Choose the organization first.'
              : people.length === 0
                ? 'This organization has no contacts yet.'
                : undefined
          }
          error={form.errors.contact_id}
        />
      </div>
      <div className="field-row">
        <SelectField
          label="Stage"
          value={values.stage}
          onChange={setStage}
          options={STAGES.map((name) => ({ value: name, label: name }))}
          error={form.errors.stage}
        />
        <TextField
          label="Probability of close"
          value={values.probability}
          onChange={(v) => form.set('probability', v)}
          inputMode="numeric"
          suffix="%"
          disabled={closed || stageChanged}
          hint={probabilityHint}
          error={form.errors.probability}
        />
      </div>
      <div className="field-row">
        <TextField
          label="Value"
          value={values.value}
          onChange={(v) => form.set('value', v)}
          inputMode="numeric"
          prefix="USD"
          error={form.errors.value}
        />
        <TextField
          label="Expected close date"
          type="date"
          value={values.expected_close_date}
          onChange={(v) => form.set('expected_close_date', v)}
          hint={dateHint}
          error={form.errors.expected_close_date}
        />
      </div>
    </FormDialog>
  )
}
