import { expect, test } from 'vitest'
import {
  formatDate, formatDateTime, formatDayShort, monthLabel, monthName, nowLocalInput, todayIso,
} from './dates'

test('a date reads as 7 Dec 2026', () => {
  expect(formatDate('2026-12-07')).toBe('7 Dec 2026')
  expect(formatDate('2027-01-22')).toBe('22 Jan 2027')
  expect(formatDate('2026-12-07T09:15:00')).toBe('7 Dec 2026')
})

test('no date reads as nothing', () => {
  expect(formatDate(null)).toBe('')
  expect(formatDate(undefined)).toBe('')
})

test('a date and time', () => {
  expect(formatDateTime('2026-12-07T09:15:00')).toBe('7 Dec 2026, 09:15')
})

test('month labels', () => {
  expect(monthLabel('2026-07')).toBe('Jul')
  expect(monthLabel('2026-12-07')).toBe('Dec')
  expect(monthName('2026-11')).toBe('November')
})

test('the short day says Today, and adds the year only when it differs', () => {
  expect(formatDayShort('2026-12-08', '2026-12-08')).toBe('Today')
  expect(formatDayShort('2026-12-01', '2026-12-08')).toBe('1 Dec')
  expect(formatDayShort('2027-01-04', '2026-12-08')).toBe('4 Jan 2027')
  expect(formatDayShort('2026-12-08T10:00:00', '2026-12-08')).toBe('Today')
})

test('today comes from the computer clock, in local time', () => {
  expect(todayIso(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07')
  expect(todayIso(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01')
  expect(nowLocalInput(new Date(2026, 11, 7, 9, 5))).toBe('2026-12-07T09:05')
})
