// Add and edit forms open in a dialog (TBL-3), on Radix Dialog. A mistake is said in words
// beside its field (GEN-8), whether the form's own check or the server found it.

import * as Dialog from '@radix-ui/react-dialog'
import * as Select from '@radix-ui/react-select'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '../api/client'

type DialogProps = {
  title: string
  submitLabel?: string
  saving?: boolean
  /** A problem that doesn't belong to one field. */
  formError?: string | null
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

export function FormDialog({
  title, submitLabel = 'Save', saving = false, formError, onSubmit, onClose, children,
}: DialogProps) {
  function submit(event: FormEvent) {
    event.preventDefault()
    event.stopPropagation()
    onSubmit()
  }
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog" aria-describedby={undefined}>
          <Dialog.Title className="dialog-title">{title}</Dialog.Title>
          <form onSubmit={submit} noValidate>
            <div className="form-fields">{children}</div>
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            <div className="dialog-actions">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? 'Saving…' : submitLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// ---- Fields --------------------------------------------------------------------------------

type FieldProps = { label: string; error?: string; hint?: string; optional?: boolean }

function FieldFrame({
  id, label, error, hint, optional, children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={`field${error ? ' invalid' : ''}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional"> optional</span>}
      </label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

type TextProps = FieldProps & {
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'tel' | 'url' | 'date' | 'datetime-local' | 'number'
  inputMode?: 'numeric' | 'decimal'
  disabled?: boolean
  placeholder?: string
  prefix?: string
  suffix?: string
  autoFocus?: boolean
}

export function TextField({
  value, onChange, type = 'text', inputMode, disabled, placeholder, prefix, suffix, autoFocus,
  ...frame
}: TextProps) {
  const id = useId()
  const input = (
    <input
      id={id}
      className="input"
      type={type}
      inputMode={inputMode}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      autoFocus={autoFocus}
      aria-invalid={frame.error ? true : undefined}
      aria-describedby={frame.error ? `${id}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  )
  return (
    <FieldFrame id={id} {...frame}>
      {prefix || suffix ? (
        <div className="input-affix">
          {prefix && <span className="affix num">{prefix}</span>}
          {input}
          {suffix && <span className="affix num">{suffix}</span>}
        </div>
      ) : (
        input
      )}
    </FieldFrame>
  )
}

export function TextAreaField({
  value, onChange, rows = 3, ...frame
}: FieldProps & { value: string; onChange: (value: string) => void; rows?: number }) {
  const id = useId()
  return (
    <FieldFrame id={id} {...frame}>
      <textarea
        id={id}
        className="input"
        rows={rows}
        value={value}
        aria-invalid={frame.error ? true : undefined}
        aria-describedby={frame.error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldFrame>
  )
}

export type Option = { value: string; label: string }

/** Radix Select doesn't allow an empty value, so "nothing chosen" travels as this. */
const NONE = '__none__'

type SelectProps = FieldProps & {
  value: string
  onChange: (value: string) => void
  options: Option[]
  /** The label for choosing nothing, such as "No organization". Leave out when a choice is required. */
  noneLabel?: string
  placeholder?: string
  disabled?: boolean
}

export function SelectField({
  value, onChange, options, noneLabel, placeholder = 'Choose', disabled, ...frame
}: SelectProps) {
  const id = useId()
  return (
    <FieldFrame id={id} {...frame}>
      <Select.Root
        value={value === '' ? (noneLabel ? NONE : '') : value}
        onValueChange={(next) => onChange(next === NONE ? '' : next)}
        disabled={disabled}
      >
        <Select.Trigger
          id={id}
          className="input select-trigger"
          aria-invalid={frame.error ? true : undefined}
          aria-describedby={frame.error ? `${id}-error` : undefined}
        >
          <Select.Value placeholder={placeholder} />
          <Select.Icon className="select-icon" aria-hidden="true">
            ▾
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className="select-content" position="popper" sideOffset={4}>
            <Select.Viewport className="select-viewport">
              {noneLabel && (
                <Select.Item className="select-item" value={NONE}>
                  <Select.ItemText>{noneLabel}</Select.ItemText>
                </Select.Item>
              )}
              {options.map((option) => (
                <Select.Item key={option.value} className="select-item" value={option.value}>
                  <Select.ItemText>{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </FieldFrame>
  )
}

// ---- Form state ----------------------------------------------------------------------------

type Errors = Record<string, string>

/** Holds a form's values and mistakes, and runs its checks before saving. */
export function useForm<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function set<K extends keyof T>(key: K, value: T[K]) {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!(key in current)) return current
      const { [key as string]: _fixed, ...rest } = current
      return rest
    })
  }

  /** Check the form, then save. Returns true when it saved. Nothing is saved until the form is valid. */
  async function submit(check: (values: T) => Errors, save: (values: T) => Promise<unknown>) {
    const found = check(values)
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length > 0) return false
    setSaving(true)
    try {
      await save(values)
      return true
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(error.fieldErrors)
        // A message for a field this form doesn't show still has to be seen.
        const unseen = Object.entries(error.fieldErrors).filter(([field]) => !(field in values))
        setFormError(unseen.length ? unseen.map(([, message]) => message).join(' ') : null)
      } else {
        setFormError(error instanceof Error ? error.message : 'Something went wrong.')
      }
      return false
    } finally {
      setSaving(false)
    }
  }

  return { values, set, errors, formError, saving, submit }
}
