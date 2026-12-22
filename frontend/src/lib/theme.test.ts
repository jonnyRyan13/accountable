import { afterEach, expect, test, vi } from 'vitest'
import { followDevice, readTheme, saveTheme, THEME_KEY } from './theme'

const root = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  // A choice the browser refused to store is held for the visit. A stored one takes its place.
  saveTheme('system')
  localStorage.clear()
  root.removeAttribute('data-theme')
})

test('the theme is System when nothing is stored', () => {
  expect(readTheme()).toBe('system')
})

test.each(['light', 'dark', 'system'])('a stored %s is read back', (stored) => {
  localStorage.setItem(THEME_KEY, stored)
  expect(readTheme()).toBe(stored)
})

test('the theme is System when something else is stored', () => {
  localStorage.setItem(THEME_KEY, 'Dark ')
  expect(readTheme()).toBe('system')
})

test('a dark left by the old button is read as dark', () => {
  // What the old sidebar button stored: the same key, with the value 'dark'.
  localStorage.setItem('accountable-mode', 'dark')
  expect(readTheme()).toBe('dark')
})

test('the theme is System when local storage cannot be read', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(readTheme()).toBe('system')
})

test('the key is the one the old button used', () => {
  expect(THEME_KEY).toBe('accountable-mode')
})

/** A stand-in for the device's light or dark setting, which jsdom does not have. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>()
  const device = {
    matches: dark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  const matchMedia = vi.fn(() => device)
  vi.stubGlobal('matchMedia', matchMedia)
  return {
    matchMedia,
    /** The person changes the device's setting. */
    turn(toDark: boolean) {
      device.matches = toDark
      for (const listener of listeners) listener()
    },
  }
}

test('saving dark marks the page as dark and stores it', () => {
  fakeDevice(false)
  saveTheme('dark')
  expect(root).toHaveAttribute('data-theme', 'dark')
  expect(localStorage.getItem(THEME_KEY)).toBe('dark')
})

test('saving light takes the mark off the page and stores it, on a dark device too', () => {
  fakeDevice(true)
  saveTheme('dark')
  saveTheme('light')
  expect(root).not.toHaveAttribute('data-theme')
  expect(localStorage.getItem(THEME_KEY)).toBe('light')
})

test('saving System follows the device: dark when the device is dark', () => {
  const device = fakeDevice(true)
  saveTheme('system')
  expect(root).toHaveAttribute('data-theme', 'dark')
  expect(localStorage.getItem(THEME_KEY)).toBe('system')
  expect(device.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)')
})

test('saving System follows the device: light when the device is light', () => {
  fakeDevice(false)
  saveTheme('dark')
  saveTheme('system')
  expect(root).not.toHaveAttribute('data-theme')
})

test('when local storage refuses the write, the page still changes', () => {
  fakeDevice(false)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(() => saveTheme('dark')).not.toThrow()
  expect(root).toHaveAttribute('data-theme', 'dark')
})

/** Local storage as a browser that blocks it has it: nothing can be read or written. */
function blockStorage() {
  const refuse = () => {
    throw new Error('blocked')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
}

test.each(['light', 'dark'] as const)('with local storage blocked, a chosen %s is still the choice', (theme) => {
  fakeDevice(false)
  blockStorage()
  saveTheme(theme)
  expect(readTheme()).toBe(theme)
})

test('with local storage blocked, a chosen Dark holds when the device changes', () => {
  const device = fakeDevice(true)
  blockStorage()
  saveTheme('dark')
  followDevice()
  device.turn(false)
  expect(root).toHaveAttribute('data-theme', 'dark')
})

test('with local storage blocked, a chosen Light holds when the device changes', () => {
  const device = fakeDevice(false)
  blockStorage()
  saveTheme('light')
  followDevice()
  device.turn(true)
  expect(root).not.toHaveAttribute('data-theme')
})

test('with local storage blocked, going back to System follows the device again', () => {
  const device = fakeDevice(false)
  blockStorage()
  saveTheme('dark')
  followDevice()
  saveTheme('system')
  expect(readTheme()).toBe('system')
  device.turn(true)
  expect(root).toHaveAttribute('data-theme', 'dark')
  device.turn(false)
  expect(root).not.toHaveAttribute('data-theme')
})

test('a choice that could be stored takes the place of one that could not', () => {
  fakeDevice(false)
  const refused = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  saveTheme('dark')
  refused.mockRestore()
  saveTheme('light')
  expect(readTheme()).toBe('light')
  // As another tab would: the stored choice is the one that counts again.
  localStorage.setItem(THEME_KEY, 'dark')
  expect(readTheme()).toBe('dark')
})

test('while System is chosen, the page changes when the device does', () => {
  const device = fakeDevice(false)
  saveTheme('system')
  followDevice()

  device.turn(true)
  expect(root).toHaveAttribute('data-theme', 'dark')
  device.turn(false)
  expect(root).not.toHaveAttribute('data-theme')
  // The choice itself is still System.
  expect(readTheme()).toBe('system')
})

test('with nothing stored, the page changes when the device does', () => {
  const device = fakeDevice(false)
  followDevice()
  device.turn(true)
  expect(root).toHaveAttribute('data-theme', 'dark')
})

test('while Light is chosen, a change of the device leaves the page alone', () => {
  const device = fakeDevice(false)
  saveTheme('light')
  followDevice()
  device.turn(true)
  expect(root).not.toHaveAttribute('data-theme')
})

test('while Dark is chosen, a change of the device leaves the page alone', () => {
  const device = fakeDevice(true)
  saveTheme('dark')
  followDevice()
  device.turn(false)
  expect(root).toHaveAttribute('data-theme', 'dark')
})

test('a choice of System made after following began is followed too', () => {
  const device = fakeDevice(false)
  saveTheme('light')
  followDevice()
  saveTheme('system')
  device.turn(true)
  expect(root).toHaveAttribute('data-theme', 'dark')
})

test('following stops when asked', () => {
  const device = fakeDevice(false)
  saveTheme('system')
  const stop = followDevice()
  stop()
  device.turn(true)
  expect(root).not.toHaveAttribute('data-theme')
})

test('a browser that cannot tell the device setting counts as light, and nothing throws', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(() => saveTheme('system')).not.toThrow()
  expect(root).not.toHaveAttribute('data-theme')
  expect(() => followDevice()()).not.toThrow()
})
