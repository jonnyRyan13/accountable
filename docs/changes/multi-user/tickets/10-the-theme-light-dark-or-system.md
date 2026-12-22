# 10: The theme: Light, Dark or System

**Part:** 3A in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** The theme can be Light, Dark or System. A browser with no saved choice is on System, System follows the device while the app is open, and a choice made with the old button is kept. Nothing a person sees changes until 3B puts it in the menu.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `frontend/src/lib/theme.ts` (new)
- `frontend/src/lib/theme.test.ts` (new)
- `frontend/index.html`

## Done when

- [x] Every test listed under `lib/theme.test.ts` in the plan's Proof is written and passes
- [x] The local storage key is still `accountable-mode`
- [x] `frontend/src/lib/mode.ts` is not edited: the old button keeps working
- [x] The page is in the right mode from its first paint, on System too (the script was checked against nine cases outside the browser; the end-to-end check for a dark device comes with 3B)
- [x] Frontend side: `npm run lint -w frontend`, `npm run typecheck -w frontend` and `npm run test -w frontend` pass
