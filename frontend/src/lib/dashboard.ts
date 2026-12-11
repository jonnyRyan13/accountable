// The dashboard's wording and the funnel's shape. The figures themselves come from the backend.

import { formatMoney, formatMoneyShort } from './money'

export type Change = { direction: 'up' | 'down' | 'same'; text: string; rest: string }

/** "Down 42%" "from November", for money: the change from last month as a percentage. */
export function moneyChange(now: number, before: number, lastMonth: string): Change {
  if (now === before) return { direction: 'same', text: 'Same', rest: `as ${lastMonth}` }
  if (before === 0) return { direction: 'up', text: 'Up', rest: `from nothing in ${lastMonth}` }
  const percent = Math.round((Math.abs(now - before) / before) * 100)
  return {
    direction: now > before ? 'up' : 'down',
    text: `${now > before ? 'Up' : 'Down'} ${percent}%`,
    rest: `from ${lastMonth}`,
  }
}

/** "Down 3" "from November", for a count. */
export function countChange(now: number, before: number, lastMonth: string): Change {
  if (now === before) return { direction: 'same', text: 'Same', rest: `as ${lastMonth}` }
  return {
    direction: now > before ? 'up' : 'down',
    text: `${now > before ? 'Up' : 'Down'} ${Math.abs(now - before)}`,
    rest: `from ${lastMonth}`,
  }
}

/** The money axis: USD 0 at the foot, then 50K, 100K, 1.5M. */
export function axisMoney(value: number): string {
  return value === 0 ? 'USD 0' : formatMoneyShort(value).replace('USD ', '')
}

export type Band = { stage: string; value: number; points: string; labelY: number }

const TOP = 6
const BAND_HEIGHT = 48
const GAP = 4
const CENTER = 110
const WIDEST = 200
/** A stage with very little value still shows as a band. */
const NARROWEST = 20
/** The last band keeps narrowing a little, so it reads as the funnel's spout. */
const SPOUT = 0.83

/** The funnel's five bands for a 340 x 268 drawing: centered, each as wide as its value, narrowing to the next. */
export function funnelBands(funnel: { stage: string; value: number }[]): Band[] {
  const most = Math.max(...funnel.map((band) => band.value), 0)
  const width = (value: number) => (most === 0 ? NARROWEST : Math.max(NARROWEST, (WIDEST * value) / most))
  return funnel.map((band, index) => {
    const top = width(band.value)
    const bottom = index + 1 < funnel.length ? width(funnel[index + 1].value) : top * SPOUT
    const y = TOP + index * (BAND_HEIGHT + GAP)
    const corners = [
      [CENTER - top / 2, y],
      [CENTER + top / 2, y],
      [CENTER + bottom / 2, y + BAND_HEIGHT],
      [CENTER - bottom / 2, y + BAND_HEIGHT],
    ]
    return {
      stage: band.stage,
      value: band.value,
      points: corners.map(([x, cornerY]) => `${Math.round(x * 10) / 10},${cornerY}`).join(' '),
      labelY: y + 21,
    }
  })
}

/** What a screen reader hears for the funnel. */
export function funnelSentence(funnel: { stage: string; value: number }[]): string {
  return `Sales funnel. ${funnel.map((band) => `${band.stage} ${formatMoneyShort(band.value)}`).join(', ')}.`
}

/** "from July to December 2026", or "from August 2026 to January 2027" across a new year. month is 2026-12. */
export function monthRange(months: { month: string; name: string }[]): string {
  const first = months[0]
  const last = months[months.length - 1]
  const firstYear = first.month.slice(0, 4)
  const lastYear = last.month.slice(0, 4)
  return `from ${first.name}${firstYear === lastYear ? '' : ` ${firstYear}`} to ${last.name} ${lastYear}`
}

/** What a screen reader hears for the revenue chart. */
export function revenueSentence(months: { month: string; name: string; revenue_won: number }[]): string {
  if (months.length === 0) return 'Line chart of revenue won each month.'
  const best = months.reduce((top, month) => (month.revenue_won > top.revenue_won ? month : top), months[0])
  const range = monthRange(months)
  if (best.revenue_won === 0) return `Line chart of revenue won each month ${range}. Nothing was won.`
  return `Line chart of revenue won each month ${range}. ${best.name} was highest at ${formatMoney(best.revenue_won)}.`
}

/** Round steps for an axis from zero: 0, 50K, 100K ... up to the first step at or above the largest value. */
export function axisTicks(largest: number, most = 5): number[] {
  if (largest <= 0) return [0, 1]
  const rough = largest / most
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough)!
  const ticks = []
  for (let tick = 0; tick < largest + step; tick += step) ticks.push(tick)
  return ticks
}
