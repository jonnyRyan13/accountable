# 11: The user menu

**Part:** 3B in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** A Sea Green circle with the person's initials sits at the right end of the top bar. Its menu shows who is signed in, the theme (Light, Dark, System) and "Sign out". The old button in the sidebar is gone.

**Blocked by:** 09 (part 2B: The top bar and the search box), 10 (part 3A: The theme: Light, Dark or System)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `frontend/src/components/UserMenu.tsx` (new)
- `frontend/src/components/UserMenu.test.tsx` (new)
- `frontend/src/styles/menu.css` (new)
- `frontend/src/components/Shell.tsx` (join file)
- `frontend/src/main.tsx` (join file)
- `frontend/src/components/ModeToggle.tsx` (deleted)
- `frontend/src/components/ModeToggle.test.tsx` (deleted)
- `frontend/src/lib/mode.ts` (deleted)
- `frontend/src/lib/mode.test.ts` (deleted)
- `frontend/src/styles/base.css`
- `e2e/mode.spec.ts`
- `e2e/menu.spec.ts` (new)
- `docs/STATUS.md`

## Done when

- [x] Every test listed under `UserMenu.test.tsx` and `e2e/menu.spec.ts` in the plan's Proof is written and passes
- [x] `e2e/mode.spec.ts` keeps its nine checks, choosing the theme through the menu
- [x] The menu is built on `@radix-ui/react-dropdown-menu` and matches the mockup in both modes
- [x] `ui-check` has looked at every screen with the menu and the search list open, in both modes (it ran, and what it found was fixed)
- [x] `docs/STATUS.md` has its line for phase 3
- [x] `npm run check` passes
- [x] The `reviewer` agent has reviewed phase 3 (it ran, and what it found was fixed)
