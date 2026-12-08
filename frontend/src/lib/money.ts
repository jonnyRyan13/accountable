// Money is whole US dollars, always shown with its currency (GEN-4).

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** The digits alone, with thousands separators: 48,000. */
export function formatAmount(value: number): string {
  return grouped.format(Math.round(value))
}

/** The full figure: USD 48,000. */
export function formatMoney(value: number): string {
  return `USD ${formatAmount(value)}`
}

function trimmed(value: number, places: number): string {
  return value.toFixed(places).replace(/\.?0+$/, '')
}

/** The short figure for tight spaces: USD 48K, USD 9.5K, USD 1.2M. */
export function formatMoneyShort(value: number): string {
  const rounded = Math.round(value)
  const size = Math.abs(rounded)
  if (size >= 999_500) return `USD ${trimmed(rounded / 1_000_000, 2)}M`
  if (size >= 10_000) return `USD ${Math.round(rounded / 1000)}K`
  if (size >= 1000) return `USD ${trimmed(rounded / 1000, 1)}K`
  return `USD ${rounded}`
}
