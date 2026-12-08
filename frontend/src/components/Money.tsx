import { formatAmount, formatMoney, formatMoneyShort } from '../lib/money'

/** Money with its currency: USD 48,000, or the short USD 48K with the full figure on hover (GEN-4). */
export function Money({ value, short = false }: { value: number; short?: boolean }) {
  if (short) {
    return (
      <span className="num money" title={formatMoney(value)}>
        {formatMoneyShort(value)}
      </span>
    )
  }
  return <span className="num money">{formatMoney(value)}</span>
}

/** A headline figure: a small USD beside large digits. Reads as "USD 816,500". */
export function BigMoney({ value }: { value: number }) {
  return (
    <>
      <span className="cur">USD</span> {formatAmount(value)}
    </>
  )
}
