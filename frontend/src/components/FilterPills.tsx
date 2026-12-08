type Option = { value: string; label?: string; count?: number }

type Props = {
  /** What is being filtered, for screen readers: "Status" or "Stage". */
  label: string
  options: Option[]
  value: string
  onChange: (value: string) => void
}

/** A row of choices where one is on, such as a table's status filter. */
export function FilterPills({ label, options, value, onChange }: Props) {
  return (
    <div className="pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`pill${option.value === value ? ' on' : ''}`}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label ?? option.value}
          {option.count !== undefined && <span className="pill-count num">{option.count}</span>}
        </button>
      ))}
    </div>
  )
}
