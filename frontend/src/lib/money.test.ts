import { expect, test } from 'vitest'
import { formatAmount, formatMoney, formatMoneyShort } from './money'

test('the full figure has the currency and thousands separators', () => {
  expect(formatMoney(48000)).toBe('USD 48,000')
  expect(formatMoney(1234567)).toBe('USD 1,234,567')
  expect(formatMoney(950)).toBe('USD 950')
})

test('zero', () => {
  expect(formatMoney(0)).toBe('USD 0')
  expect(formatMoneyShort(0)).toBe('USD 0')
})

test('the short figure uses K and M', () => {
  expect(formatMoneyShort(48000)).toBe('USD 48K')
  expect(formatMoneyShort(1200000)).toBe('USD 1.2M')
  expect(formatMoneyShort(2410000)).toBe('USD 2.41M')
  expect(formatMoneyShort(859000)).toBe('USD 859K')
  expect(formatMoneyShort(9500)).toBe('USD 9.5K')
  expect(formatMoneyShort(1000)).toBe('USD 1K')
  expect(formatMoneyShort(950)).toBe('USD 950')
})

test('a figure just under a million rounds up to M, not to 1000K', () => {
  expect(formatMoneyShort(999600)).toBe('USD 1M')
  expect(formatMoneyShort(999400)).toBe('USD 999K')
})

test('the amount alone', () => {
  expect(formatAmount(816500)).toBe('816,500')
})
