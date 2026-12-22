import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useId, useState } from 'react'
import { signOut } from '../auth/session'
import { useMe } from '../auth/useMe'
import { readTheme, saveTheme, type Theme } from '../lib/theme'
import { initials } from '../lib/who'

/** The theme rows, in the order the menu shows them (MENU-1). */
const THEMES: { theme: Theme; label: string }[] = [
  { theme: 'light', label: 'Light' },
  { theme: 'dark', label: 'Dark' },
  { theme: 'system', label: 'System' },
]

/** What the button shows in place of initials when it can't learn who is signed in: a plain figure. */
function UnknownPerson() {
  return (
    <svg className="user-button-unknown" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  )
}

/**
 * The circle with the person's initials at the right end of the top bar, and its menu: who is
 * signed in, the theme, and "Sign out" (MENU-1). Radix gives it the keyboard rules (MENU-2).
 */
export function UserMenu() {
  const me = useMe()
  const [theme, setTheme] = useState<Theme>(readTheme)
  // Whether the keyboard was the last thing used on the menu. The browser can't tell: Radix moves
  // focus to a row for the mouse as it does for the arrow keys. The focus ring is for the keys.
  const [byKeys, setByKeys] = useState(false)
  const whoId = useId()
  const themeId = useId()
  // The name, or the email when the person has no name (WHO-4). Empty until the backend answers.
  const person = me.data?.name ?? me.data?.email ?? ''
  // Only when there is nothing to show. A later fetch that fails keeps the details the first one brought.
  const unknown = me.isError && !me.data

  function choose(value: string) {
    const chosen = THEMES.find((row) => row.theme === value)
    if (!chosen) return
    saveTheme(chosen.theme)
    setTheme(chosen.theme)
  }

  return (
    <DropdownMenu.Root>
      {/* The button keeps its shape and opens the menu whatever `GET /api/me` does: the theme and
          "Sign out" don't depend on it. */}
      <DropdownMenu.Trigger
        className="user-button"
        aria-label="Menu"
        onKeyDown={() => setByKeys(true)}
        onPointerDown={() => setByKeys(false)}
      >
        {unknown ? <UnknownPerson /> : initials(person)}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="user-menu"
          align="end"
          sideOffset={8}
          aria-describedby={whoId}
          data-keys={byKeys ? '' : undefined}
          onKeyDown={() => setByKeys(true)}
          onPointerMove={() => setByKeys(false)}
        >
          <div className="user-menu-who" id={whoId}>
            {me.isPending ? (
              <div className="user-menu-sub">Loading your details…</div>
            ) : unknown ? (
              <div className="user-menu-sub">Couldn't load your details.</div>
            ) : (
              <>
                <div className="user-menu-sub">Signed in as</div>
                <div className="user-menu-person">{person}</div>
              </>
            )}
          </div>
          <DropdownMenu.Label className="user-menu-label" id={themeId}>
            Theme
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={theme} onValueChange={choose} aria-labelledby={themeId}>
            {THEMES.map((row) => (
              <DropdownMenu.RadioItem key={row.theme} value={row.theme} className="user-menu-row">
                <span className="user-menu-tick" aria-hidden="true">
                  <DropdownMenu.ItemIndicator>✓</DropdownMenu.ItemIndicator>
                </span>
                {row.label}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <div className="user-menu-gap" />
          <DropdownMenu.Item className="user-menu-row" onSelect={() => void signOut()}>
            <span className="user-menu-tick" aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
