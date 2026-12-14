import { afterEach, expect, test, vi } from 'vitest'
import { MODE_KEY, readMode, saveMode } from './mode'

const root = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  root.removeAttribute('data-theme')
})

test('the mode is light when nothing is stored', () => {
  expect(readMode()).toBe('light')
})

test('the mode is dark when dark is stored', () => {
  localStorage.setItem(MODE_KEY, 'dark')
  expect(readMode()).toBe('dark')
})

test('the mode is light when something else is stored', () => {
  localStorage.setItem(MODE_KEY, 'Dark ')
  expect(readMode()).toBe('light')
})

test('the mode is light when local storage cannot be read', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(readMode()).toBe('light')
})

test('saving dark marks the page as dark and stores it', () => {
  saveMode('dark')
  expect(root).toHaveAttribute('data-theme', 'dark')
  expect(localStorage.getItem(MODE_KEY)).toBe('dark')
})

test('saving light takes the mark off the page and stores it', () => {
  saveMode('dark')
  saveMode('light')
  expect(root).not.toHaveAttribute('data-theme')
  expect(localStorage.getItem(MODE_KEY)).toBe('light')
})

test('when local storage refuses the write, the page still changes', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(() => saveMode('dark')).not.toThrow()
  expect(root).toHaveAttribute('data-theme', 'dark')
})
