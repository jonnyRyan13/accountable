import { expect, test } from 'vitest'
import {
  axisMoney,
  axisTicks,
  countChange,
  funnelBands,
  funnelSentence,
  moneyChange,
  monthRange,
  revenueSentence,
} from './dashboard'

test('the change in revenue from last month is a percentage', () => {
  expect(moneyChange(118000, 203500, 'November')).toEqual({
    direction: 'down',
    text: 'Down 42%',
    rest: 'from November',
  })
  expect(moneyChange(150, 100, 'May')).toEqual({ direction: 'up', text: 'Up 50%', rest: 'from May' })
  expect(moneyChange(100, 100, 'May')).toEqual({ direction: 'same', text: 'Same', rest: 'as May' })
  expect(moneyChange(0, 0, 'May').direction).toBe('same')
})

test('a month after nothing was won has no percentage to give', () => {
  expect(moneyChange(5000, 0, 'May')).toEqual({ direction: 'up', text: 'Up', rest: 'from nothing in May' })
})

test('the change in deals won is a count', () => {
  expect(countChange(4, 7, 'November')).toEqual({ direction: 'down', text: 'Down 3', rest: 'from November' })
  expect(countChange(3, 1, 'May')).toEqual({ direction: 'up', text: 'Up 2', rest: 'from May' })
  expect(countChange(2, 2, 'May')).toEqual({ direction: 'same', text: 'Same', rest: 'as May' })
})

test('the money axis names the currency once, at zero', () => {
  expect([0, 50000, 250000, 1500000].map(axisMoney)).toEqual(['USD 0', '50K', '250K', '1.5M'])
})

const funnel = [
  { stage: 'New', value: 2000 },
  { stage: 'Qualified', value: 1500 },
  { stage: 'Proposal', value: 1000 },
  { stage: 'Negotiation', value: 500 },
  { stage: 'Won', value: 250 },
]

function widths(points: string): { top: number; bottom: number; center: number } {
  const [a, b, c, d] = points.split(' ').map((point) => point.split(',').map(Number))
  return { top: b[0] - a[0], bottom: c[0] - d[0], center: (a[0] + b[0]) / 2 }
}

test('each band of the funnel is as wide as its value and narrows to the next', () => {
  const bands = funnelBands(funnel)
  expect(bands.map((band) => band.stage)).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won'])
  const shapes = bands.map((band) => widths(band.points))
  expect(shapes.map((shape) => shape.top)).toEqual([200, 150, 100, 50, 25])
  // The foot of each band meets the top of the next.
  expect(shapes.slice(0, 4).map((shape) => shape.bottom)).toEqual([150, 100, 50, 25])
  expect(shapes[4].bottom).toBeLessThan(25)
  // All centered on the same line.
  expect(new Set(shapes.map((shape) => shape.center))).toEqual(new Set([110]))
})

test('a stage with very little value still shows, and an empty funnel still draws', () => {
  const thin = funnelBands([
    { stage: 'New', value: 1000000 },
    { stage: 'Won', value: 1 },
  ])
  expect(widths(thin[1].points).top).toBe(20)
  const empty = funnelBands(funnel.map((band) => ({ ...band, value: 0 })))
  expect(empty).toHaveLength(5)
  expect(empty.every((band) => !band.points.includes('NaN'))).toBe(true)
})

test('the sentences for screen readers say what the charts show', () => {
  expect(funnelSentence(funnel.slice(0, 2))).toBe('Sales funnel. New USD 2K, Qualified USD 1.5K.')
  const months = [
    { month: '2026-07', name: 'July', revenue_won: 100 },
    { month: '2026-08', name: 'August', revenue_won: 203500 },
    { month: '2026-09', name: 'September', revenue_won: 50 },
  ]
  expect(revenueSentence(months)).toBe(
    'Line chart of revenue won each month from July to September 2026. August was highest at USD 203,500.',
  )
  expect(revenueSentence(months.map((month) => ({ ...month, revenue_won: 0 })))).toContain('Nothing was won.')
})

test('a range of months that crosses a new year names both years', () => {
  expect(
    monthRange([
      { month: '2026-07', name: 'July' },
      { month: '2026-12', name: 'December' },
    ]),
  ).toBe('from July to December 2026')
  expect(
    monthRange([
      { month: '2026-08', name: 'August' },
      { month: '2027-01', name: 'January' },
    ]),
  ).toBe('from August 2026 to January 2027')
})

test('the money axis climbs in round steps to just past the largest figure', () => {
  expect(axisTicks(203500)).toEqual([0, 50000, 100000, 150000, 200000, 250000])
  expect(axisTicks(266500)).toEqual([0, 100000, 200000, 300000])
  expect(axisTicks(100000)).toEqual([0, 20000, 40000, 60000, 80000, 100000])
  expect(axisTicks(900)).toEqual([0, 200, 400, 600, 800, 1000])
  expect(axisTicks(0)).toEqual([0, 1])
})
