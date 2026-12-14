# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

Dark mode is green: a dark green page with panels, cards and the sidebar in different shades of green. This replaces the dark surfaces in the brand skill (a `#04232E` page with black panels), so the change updates the brand skill to match.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The choice is kept in the browser's local storage, not the database. No backend change. `npm run seed` doesn't reset it.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode is at least 4.5:1 against its background. Bold text at 14 px or more may be 3:1, the exception spec.md already uses.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
