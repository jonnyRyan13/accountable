import { useState } from 'react'
import { readMode, saveMode, type Mode } from '../lib/mode'

/** The switch between light and dark mode at the foot of the sidebar (THEME-1). */
export function ModeToggle() {
  const [mode, setMode] = useState<Mode>(readMode)
  const other: Mode = mode === 'dark' ? 'light' : 'dark'

  function change() {
    saveMode(other)
    setMode(other)
  }

  return (
    <button type="button" className="mode-toggle" onClick={change}>
      {other === 'dark' ? 'Dark mode' : 'Light mode'}
    </button>
  )
}
