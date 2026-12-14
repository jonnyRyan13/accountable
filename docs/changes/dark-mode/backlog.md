# Backlog: dark mode

Noticed while building dark mode, and not done.

- **An existing end-to-end test failed once.** `e2e/records.spec.ts`, "a deleted record reached with the Back button says it was deleted", failed on one full run of `npm run check`: the deleted deal's page was still showing after five seconds. It passed three times on its own and on the next full run. Dark mode doesn't touch how records are fetched, but the cause wasn't found.
- **Contrast is tested token against token, not screen by screen.** `tokens.test.ts` proves each text color against the backgrounds it is meant for. It can't see an element that uses an unlisted pair. `@axe-core/playwright` would check every screen, at the cost of a new dependency.
- **In dark mode a disabled input is darker than a working one.** It uses the Page color, as in light mode, where that reads as greyed out. On dark green it reads as sunk in, which is clear enough but not the same signal.
- **In `npm run dev`, a dark-mode page is the browser's own dark grey for a moment before it turns green**, because the styles arrive with the app's script. A built copy of the app (`vite build`) would load them first.
- **Three brand colors are dim as fills on dark green** (the spec's concern 22): Cerulean, Raspberry and Slate bars and dots. Slate has a lighter dark-mode value; the other two are unchanged.
- **The mode button has no icon** and sits alone at the sidebar's foot. A sun and moon would make it quicker to find.
- **The app doesn't follow the computer's own setting** (the spec's concern 21), as the intent asked.
- **The hover and drag colors were checked by eye in dark mode only.** The light-mode screenshot comparison covers screens at rest; hovers in light mode keep their old values by construction, not by a picture.
