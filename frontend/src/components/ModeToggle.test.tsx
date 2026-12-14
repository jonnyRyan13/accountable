import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { MODE_KEY } from '../lib/mode'
import { ModeToggle } from './ModeToggle'

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

test('with nothing stored the button offers dark mode', () => {
  render(<ModeToggle />)
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
})

test('clicking it switches to dark mode and offers light mode', async () => {
  render(<ModeToggle />)
  await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
  expect(localStorage.getItem(MODE_KEY)).toBe('dark')
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
})

test('clicking again switches back to light mode', async () => {
  render(<ModeToggle />)
  await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
  await userEvent.click(screen.getByRole('button', { name: 'Light mode' }))
  expect(localStorage.getItem(MODE_KEY)).toBe('light')
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
})

test('with dark stored it starts by offering light mode', () => {
  localStorage.setItem(MODE_KEY, 'dark')
  render(<ModeToggle />)
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
})

test('it can be pressed with the keyboard', async () => {
  render(<ModeToggle />)
  await userEvent.tab()
  expect(screen.getByRole('button', { name: 'Dark mode' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
})
