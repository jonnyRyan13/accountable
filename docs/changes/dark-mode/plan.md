# Plan: dark mode

This is how to build what `docs/changes/dark-mode/intent.md` asks for, as `docs/spec.md` describes it (THEME-1 to THEME-4, GEN-2, GEN-6, NAV-1 and section 4). The intent wins over the spec, and the spec wins over this plan. Read both, then `docs/STANDARDS.md` and `docs/standards/typescript-react.md`, before phase 0.

The change is in the frontend only. No backend file, database table or API changes, and no dependency is added.

How it works, in short:

- The mode is an attribute on the page's root element: `<html data-theme="dark">`. With no attribute the app is in light mode.
- `frontend/src/styles/tokens.css` defines every color once under `:root` (light, as today) and again under `:root[data-theme='dark']`. Nothing else in the frontend names a color.
- The choice is kept in local storage under the key `accountable-mode`, as `dark` or `light`. Any other value, or none, means light.
- A short script in the head of `frontend/index.html` reads the key and sets the attribute before the page first paints (THEME-2).
- Charts take their colors as `var(--token)` strings, the way the funnel already does, so they change with the mode without being drawn again.

## 1. Files that change

### New files

| File | Purpose |
|---|---|
| `frontend/src/lib/mode.ts` | `readMode()` returns `'light'` or `'dark'` from local storage. `saveMode(mode)` sets the attribute on the root element and writes local storage. The `Mode` type and the storage key live here |
| `frontend/src/lib/mode.test.ts` | Unit tests for the two functions |
| `frontend/src/components/ModeToggle.tsx` | The button at the foot of the sidebar (THEME-1). Holds the current mode in `useState`, starting from `readMode()` |
| `frontend/src/components/ModeToggle.test.tsx` | Unit tests for the button |
| `frontend/src/styles/tokens.test.ts` | Unit tests for the tokens: contrast in dark mode, and no color written outside `tokens.css` |
| `e2e/mode.spec.ts` | The end-to-end tests in section 4 |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The four screenshots the intent asks for |
| `docs/changes/dark-mode/backlog.md` | "Noticed, not done", if anything is |

### Existing files

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | New tokens with their light values (phase 1). The dark block and `color-scheme` (phase 2) |
| `frontend/src/styles/base.css` | 6 colors become tokens: the sidebar's background, focus ring and hover, the name's white, the two button hovers. Text on Sea Green uses the new Midnight token. The sidebar becomes a column so the toggle sits at its foot (phase 3) |
| `frontend/src/styles/components.css` | 5 colors become tokens: the table row hover, the dialog's backdrop, the message's background and whites |
| `frontend/src/styles/dashboard.css` | 4 colors become tokens: the panel hover shadow, the chart tooltip, the overdue count's white |
| `frontend/src/styles/pipeline.css` | 4 colors become tokens: the column a card is over, the card hover shadow, the Won or Lost box a card is over |
| `frontend/src/pages/Dashboard.tsx` | The 8 colors written in the file (`GREEN`, `RASPBERRY`, `GRID`, the axis fill, both tooltip cursors, the two dot fills) become `var(--token)` strings |
| `frontend/src/components/Shell.tsx` | Renders `ModeToggle` at the foot of the sidebar |
| `frontend/index.html` | The script that sets the mode before first paint |
| `.claude/skills/brand/SKILL.md` | The "Dark mode" line under Surfaces becomes the green surfaces. In a commit of its own |
| `docs/spec.md` | Already describes dark mode. Corrected in the same phase if the build finds it wrong |
| `docs/STATUS.md` | An entry when the work is finished |

Files that should not change: everything in `backend/`, the existing files in `e2e/`, `playwright.config.ts`, `package.json` and `frontend/package.json`. `README.md`, `course/`, `community_contributions/` and `docs/mockups/` are left alone, as always.

### The tokens

Existing tokens keep their light values. The dark values below are the starting point; phase 4 may adjust them after seeing them on screen, as long as the contrast test still passes.

| Token | Light | Dark |
|---|---|---|
| `--page` | `#f0f4f5` | `#061f17` |
| `--panel` | `#ffffff` | `#0c2e22` |
| `--ink` | `#073b4c` | `#cdd8db` |
| `--ink-soft` | `#52727d` | `#8fb5a5` |
| `--line` | `#dde5e7` | `#24503f` |
| `--mist` | `#cdd8db` | same |
| `--green`, `--marigold`, `--coral`, `--cerulean`, `--raspberry` | as today | same |
| `--slate` | `#4f7482` | `#8fb0bc` |
| `--green-text` | `#047a5c` | `#06d6a0` |
| `--marigold-text` | `#8a5a00` | `#ffc145` |
| `--coral-text` | `#b5482a` | `#f78c6b` |
| `--cerulean-text` | `#0e7396` | `#5cc4e6` |
| `--raspberry-text` | `#c72c52` | `#ff8fa8` |
| `--slate-text` | `#3f5f6b` | `#b4ccd4` |
| `--green-tint` | `#ddf8f0` | `#0f4534` |
| `--marigold-tint` | `#fff1d2` | `#4a3a10` |
| `--coral-tint` | `#fde5dd` | `#55291c` |
| `--cerulean-tint` | `#dceef5` | `#0e3f52` |
| `--raspberry-tint` | `#fde3ea` | `#5a1c2c` |
| `--slate-tint` | `#e3eaec` | `#2a4038` |
| `--shadow`, `--shadow-raised` | as today | `none` |

New tokens. Each light value is the color written in the code today, so light mode does not change.

| Token | Light | Dark | Replaces |
|---|---|---|---|
| `--raised` | `#ffffff` | `#143d2e` | `--panel` on dialogs, inputs and secondary buttons |
| `--sidebar` | `#073b4c` | `#03140e` | `--ink` as the sidebar's background |
| `--message` | `#073b4c` | `#143d2e` | `--ink` as the background of messages and chart tooltips |
| `--message-error` | `#c72c52` | same | `--raspberry-text` as the background of an error message |
| `--midnight` | `#073b4c` | same | `--ink` as the text on Sea Green: primary buttons and the current section's pill |
| `--white` | `#ffffff` | same | `#fff` as text on Raspberry, on messages and in the sidebar |
| `--chart-dot` | `#ffffff` | `#0c2e22` | `#fff` inside the revenue line's dots |
| `--focus` | `#118ab2` | `#5cc4e6` | `--cerulean` as the focus ring |
| `--green-hover` | `#05c493` | same | The primary button's hover |
| `--raspberry-hover` | `#e63862` | same | The Delete button's hover |
| `--row-hover` | `#f7fafa` | `#113528` | The table row hover |
| `--wash` | `rgba(7, 59, 76, 0.05)` | `rgba(205, 216, 219, 0.06)` | The column a card is over, and the bar chart's tooltip cursor |
| `--sidebar-hover` | `rgba(255, 255, 255, 0.08)` | same | The hover on a sidebar link |
| `--scrim` | `rgba(7, 59, 76, 0.45)` | `rgba(0, 0, 0, 0.6)` | The backdrop behind a dialog |
| `--drop-target` | `#f4fafc` | `#123a44` | The Won or Lost box a card is over |
| `--shadow-hover` | the shadow written three times today | `none` | The hover shadow on a card and on a linked panel |

## 2. Order of work

Five phases, in order. `npm run check` passes at the end of each one, and each ends with its commit on the `dark-mode` branch. Commit messages are Conventional Commits. Never push.

### Phase 0: a baseline to compare with

Nothing is committed in this phase.

1. Check `git branch` shows `* dark-mode` and the tree is clean. Run `npm run check` and see it pass.
2. Write a throwaway Playwright file that opens each screen in light mode at 1440 by 900 and saves a full-page screenshot: the dashboard, the three tables, one record page of each kind, the pipeline, an open "Add deal" form and an open delete dialog. Keep the file and its screenshots in the scratchpad, not in the repo.
3. Run it against freshly seeded data. These are the "before" pictures for phase 1.

### Phase 1: every color becomes a token

A refactor. Light mode looks exactly the same afterwards and there is still no dark mode.

1. Write `tokens.test.ts` with its "no color outside `tokens.css`" test first, and see it fail on the 27 colors there today.
2. Add the new tokens to `tokens.css` with their light values.
3. Replace each written color in the four style files and in `Dashboard.tsx` with its token. Use the "Replaces" column above.
4. Go through every use of `--ink` and `--panel` and decide what it means there. A background that must stay dark in both modes becomes `--sidebar` or `--message`. Text on Sea Green becomes `--midnight`. A dialog, input or secondary button becomes `--raised`. Everything else stays.
5. Run the phase 0 file again and compare the new screenshots with the "before" ones, pixel for pixel, on the same day's seed. They must be identical. Fix any that differ.

Commit: `refactor: move every color into tokens`.

### Phase 2: the dark tokens

After this phase, setting `data-theme="dark"` on the root element by hand shows dark mode. There is still no toggle.

1. Add the contrast tests to `tokens.test.ts` first (section 4), and see them fail because there is no dark block.
2. Add the `:root[data-theme='dark']` block to `tokens.css` with the dark values, and `color-scheme: dark` inside it, so the browser's own scrollbars, date pickers and drop-downs go dark too. Add `color-scheme: light` to `:root`.
3. Set the attribute by hand in the browser and look at the dashboard and the pipeline. Fix anything plainly wrong; the full pass is phase 4.

Commit: `feat: add the dark mode colors`.

### Phase 3: the toggle, and remembering the choice

1. `mode.ts`, test first. `readMode()` returns `'dark'` only when the stored value is exactly `dark`. If local storage can't be read or written (a browser can block it), the mode still changes for this visit and is not remembered.
2. `ModeToggle.tsx`, test first. A `button` that reads "Dark mode" in light mode and "Light mode" in dark mode, and calls `saveMode` with the other mode when clicked.
3. Put it in `Shell.tsx`, after the links. In `base.css` make the sidebar a column with the toggle pushed to the foot, styled like a sidebar link, using tokens only.
4. Add the script to the head of `index.html`. It does only this: if the stored value is `dark`, set the attribute. It repeats the key's name from `mode.ts`, because it runs before any module loads; a comment in each file points at the other.
5. Write `e2e/mode.spec.ts` (section 4).

Commit: `feat: add a toggle between light and dark mode`.

### Phase 4: look at everything, and finish

1. With the `brand` skill loaded, use the app in a real browser in dark mode, as a salesperson would: every section, a record page of each kind, each form, the delete dialog, a pipeline drag with its message and Undo, a failed load, an empty table, both charts' tooltips, the focus ring on each kind of control. Then the same in light mode. Check the console is clean.
2. Fix what is wrong by changing token values, not by adding a rule for dark mode in another style file. If a fix needs a new token, add it with a light value equal to today's color.
3. Save the four screenshots in `docs/changes/dark-mode/` at 1440 by 900, from freshly seeded data.
4. Correct `docs/spec.md` wherever the build ended up different, including any token value in its section 4. Commit: `feat: finish dark mode` (with the screenshots and the spec).
5. Update the "Dark mode" line under Surfaces in `.claude/skills/brand/SKILL.md` to the green surfaces. Commit on its own: `docs: make the brand's dark mode green`.
6. Add the entry to `docs/STATUS.md`, and `backlog.md` if anything was noticed and not done. Commit: `docs: record the dark mode change`.
7. Run `npm run check` one last time.

## 3. Risks

1. **Light mode changes by accident.** Phase 1 touches about 30 lines of color across six files, and the intent says light mode must look exactly as it does today. The pixel comparison in phase 1 is the guard, which is why the refactor is its own phase before any dark color exists.
2. **`--ink` means two things today.** It is the text color and also three dark backgrounds (the sidebar, messages, the chart tooltip), and it is the text on Sea Green buttons. In dark mode it becomes Sea Mist, so any use that is missed turns a background pale or makes button text unreadable. Phase 1, step 4 goes through every use.
3. **`--raspberry-text` is also a background.** The error message uses it behind white text. In dark mode it becomes pale pink, so the message gets its own `--message-error` token.
4. **The wrong mode shows for a moment on load.** If the mode were set by React, a dark-mode user would see a white page first. The script in `index.html` prevents it, and an end-to-end test holds the app's script back to prove the page is already dark.
5. **Charts might not follow.** Recharts writes colors into the SVG as attributes. `var(--token)` works there (the funnel does it today), but the gradient's stops and the axis text are new cases. An end-to-end test reads the colors the browser actually used, in both modes.
6. **Browser-drawn parts stay light.** Scrollbars, the date picker and drop-down lists ignore the tokens. `color-scheme` covers them; phase 4 checks them by eye, because a test can't see them.
7. **The palette has only been checked by arithmetic.** Dark green surfaces with a blue-grey text color may look wrong on screen, and the brand colors may clash with green. Phase 4 can change the values; the contrast test stops a change from breaking THEME-4.
8. **The contrast test checks pairs, not screens.** It proves each text token against each background it is listed with, not that every element uses a sensible pair. A full audit would need a new dependency (`@axe-core/playwright`), which the intent rules out without a case. This plan doesn't make that case: the by-eye pass in phase 4 covers the gap. It goes in the backlog as a later option.
9. **Existing end-to-end tests.** They run in a fresh browser each time, so they stay in light mode and should pass unchanged. If one fails, the cause is the refactor, not the test: fix the code.
10. **The brand skill.** The spec says the brand skill wins, and until phase 4, step 5 it still describes black panels on `#04232E`. The intent is the authority for this change. If the owner decides not to change the skill, the spec's opening line of section 4 needs an exception instead.
11. **Local storage is shared by everything on the same address.** Another app run on `localhost:5173` could, in theory, hold the same key. The key's name carries the app's name to make that unlikely.

## 4. Proof

The change is done when all of this holds.

### The intent's success criteria

1. `npm run check` passes.
2. `e2e/mode.spec.ts` proves the toggle works and is remembered after a reload (tests 1 to 3 below).
3. The four screenshots are in `docs/changes/dark-mode/`.

### Unit tests (Vitest)

`frontend/src/lib/mode.test.ts`

- `readMode()` returns `light` when nothing is stored.
- It returns `dark` when `dark` is stored.
- It returns `light` when something else is stored.
- `saveMode('dark')` sets `data-theme="dark"` on the root element and stores `dark`.
- `saveMode('light')` removes the attribute and stores `light`.
- When local storage refuses the write, `saveMode` still sets the attribute and doesn't throw.

`frontend/src/components/ModeToggle.test.tsx`

- With nothing stored, there is a button named "Dark mode".
- Clicking it stores `dark`, and the button is now named "Light mode".
- Clicking again stores `light`, and the button is named "Dark mode" again.
- With `dark` already stored, it starts as "Light mode".
- It can be pressed with the keyboard.

`frontend/src/styles/tokens.test.ts`

- No file in `frontend/src` other than `tokens.css` contains a hex color, `rgb(` or `hsl(`. Test files are skipped.
- Every token in the dark block also exists in the light block, so a mistyped name fails.
- In dark mode, `--ink`, `--ink-soft` and each `-text` token is at least 4.5:1 against `--page`, `--panel` and `--raised` (THEME-4).
- In dark mode, each `-text` token is at least 4.5:1 against its own `-tint`.
- `--white` is at least 4.5:1 against `--message` and `--message-error` in both modes, and `--midnight` against `--green`.
- `--mist` is at least 4.5:1 against `--sidebar` in both modes.
- `--white` on `--raspberry` is at least 3:1, the level for bold text at 14 px or more.

### End-to-end tests (Playwright)

`e2e/mode.spec.ts`. Each test starts in a fresh browser, so with nothing stored, and each checks the console for errors.

1. **Starts in light mode.** The button reads "Dark mode" and the page's background is the light Page color.
2. **The toggle works.** Clicking it makes the page's background, a panel and the sidebar their dark colors, without a reload, and the button reads "Light mode". Clicking again puts all three back.
3. **The choice is remembered.** After switching to dark and reloading, the app is dark and the button reads "Light mode". After switching back and reloading, it is light.
4. **Dark from the first paint.** With dark stored and the app's own script held back, the page's background is already the dark Page color.
5. **On every screen.** The button is there on the dashboard, the three tables, a record page and the pipeline, and the mode holds while moving between them.
6. **Nothing else changes.** On the Contacts table with a search typed and a status filter chosen, switching mode leaves the address, the search and the rows as they were. The mode is also still dark after a deal is added through the "Add deal" form.
7. **Dialogs follow the mode.** In dark mode the "Add deal" form and a delete dialog have the Raised background and Ink text.
8. **Messages follow the mode.** In dark mode a card moved to another column with the keyboard shows its message on the Message background, and Undo still works.
9. **Charts follow the mode.** On the dashboard, the axis labels, the grid lines and the revenue line's dots use the light colors in light mode and the dark ones after switching, and a tooltip opens on the Message background.

The existing end-to-end tests pass unchanged.

### Checked by hand

- **Light mode is unchanged:** the phase 1 screenshots match the phase 0 ones, pixel for pixel.
- **Both modes by eye:** the phase 4 pass over every screen, against the spec's section 4 and the brand skill, with a clean console.
- **`git diff --stat main`** shows no file under `backend/` and no change to either `package.json`.
