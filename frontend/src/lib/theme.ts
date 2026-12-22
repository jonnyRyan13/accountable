export type Theme = 'light' | 'dark' | 'system'

/**
 * Where the browser keeps the choice (THEME-2). It is the key the old sidebar button
 * used, so a choice made with it is kept. The script in index.html repeats this key and the
 * rule below, because it runs before any module: change one, change the other.
 */
export const THEME_KEY = 'accountable-mode'

/**
 * A choice the browser refused to store, held for this visit so it still counts: the tick stays on
 * it and a change of the device leaves it alone. Null whenever the last choice could be stored.
 */
let unstored: Theme | null = null

/** The theme last chosen in this browser. System unless light or dark was stored. */
export function readTheme(): Theme {
  if (unstored !== null) return unstored
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    // A browser can block local storage. The app then follows the device.
    return 'system'
  }
}

/** Asks the device whether it is set to dark. */
const DEVICE_IS_DARK = '(prefers-color-scheme: dark)'

/** The device's own setting. Undefined where the browser cannot say, which counts as light. */
function device(): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DEVICE_IS_DARK) : undefined
}

/** Put the page in the mode this theme means now. tokens.css holds the colors for each mode. */
function show(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && device()?.matches === true)
  const root = document.documentElement
  if (dark) root.setAttribute('data-theme', 'dark')
  else root.removeAttribute('data-theme')
}

/** Put the page in this theme and remember it. System takes the device's setting (THEME-5). */
export function saveTheme(theme: Theme) {
  show(theme)
  try {
    localStorage.setItem(THEME_KEY, theme)
    unstored = null
  } catch {
    // Local storage is blocked: the theme holds for this visit and is not remembered.
    unstored = theme
  }
}

/**
 * Keep the page in step with the device while System is chosen (THEME-5): when the device's
 * setting changes, the page changes with it, without a reload. A choice of Light or Dark is left
 * alone. Call it once when the app starts. Returns a function that stops the following.
 */
export function followDevice(): () => void {
  const setting = device()
  if (!setting) return () => {}
  const onChange = () => {
    if (readTheme() === 'system') show('system')
  }
  setting.addEventListener('change', onChange)
  return () => setting.removeEventListener('change', onChange)
}
