// The "Done" box on a follow-up, in a timeline and on the dashboard. On Radix Checkbox.

import * as Checkbox from '@radix-ui/react-checkbox'
import { useId } from 'react'
import { useSetDone } from '../api/hooks'

export function DoneCheckbox({ id, done, about }: { id: number; done: boolean; about: string }) {
  const setDone = useSetDone()
  const boxId = useId()
  return (
    <span className="done">
      <Checkbox.Root
        id={boxId}
        className="checkbox"
        checked={done}
        disabled={setDone.isPending}
        aria-label={`Done: ${about}`}
        onCheckedChange={(checked) => setDone.mutate({ id, done: checked === true })}
      >
        <Checkbox.Indicator aria-hidden="true">✓</Checkbox.Indicator>
      </Checkbox.Root>
      <label htmlFor={boxId} aria-hidden="true">
        Done
      </label>
    </span>
  )
}
