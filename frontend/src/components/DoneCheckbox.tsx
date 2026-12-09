// The "Done" box on a follow-up, in a timeline and on the dashboard. On Radix Checkbox.

import * as Checkbox from '@radix-ui/react-checkbox'
import { useId } from 'react'
import { useSetDone } from '../api/hooks'

type Props = {
  id: number
  done: boolean
  /** What the follow-up is, for the box's spoken name. */
  about: string
  /** Show the word "Done" beside the box. Left out in tight lists, where the box is still named. */
  label?: boolean
}

export function DoneCheckbox({ id, done, about, label = true }: Props) {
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
      {label && (
        <label htmlFor={boxId} aria-hidden="true">
          Done
        </label>
      )}
    </span>
  )
}
