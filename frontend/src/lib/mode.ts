export type Mode = 'light' | 'dark'

/** Where the browser keeps the choice (THEME-2). The script in index.html reads the same key. */
export const MODE_KEY = 'accountable-mode'

/** The mode last chosen in this browser. Light unless dark was stored. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    // A browser can block local storage. The app then opens in light mode.
    return 'light'
  }
}

/** Put the page in this mode and remember it. tokens.css holds the colors for each mode. */
export function saveMode(mode: Mode) {
  const root = document.documentElement
  if (mode === 'dark') root.setAttribute('data-theme', 'dark')
  else root.removeAttribute('data-theme')
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // Local storage is blocked: the mode holds for this visit and is not remembered.
  }
}
