/** A stage in its color, always with its name. */
export function StageTag({ stage }: { stage: string }) {
  const key = stage.toLowerCase()
  return (
    <span className={`tag stage-tag ${key}`}>
      <i className={`bg-${key}`} aria-hidden="true" />
      {stage}
    </span>
  )
}

/** A contact's status. */
export function StatusTag({ status }: { status: string }) {
  return <span className={`tag ${status.toLowerCase()}`}>{status}</span>
}
