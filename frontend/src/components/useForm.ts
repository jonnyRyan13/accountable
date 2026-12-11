// A form's values and mistakes (GEN-8), whether the form's own check or the server found them.

import { useState } from 'react'
import { ApiError } from '../api/client'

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
