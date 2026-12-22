# 09: The top bar and the search box

**Part:** 2B in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** A top bar on every screen holds a search box. Typing shows a list under it, grouped by kind, that works with the mouse and the keyboard. Opening a result clears the box.

**Blocked by:** 07 (part 1F: End-to-end sign-in, and the first run on Supabase)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `frontend/src/components/TopBar.tsx` (new)
- `frontend/src/components/SearchBox.tsx` (new)
- `frontend/src/components/SearchBox.test.tsx` (new)
- `frontend/src/lib/search.ts` (new)
- `frontend/src/lib/search.test.ts` (new)
- `frontend/src/api/search.ts` (new)
- `frontend/src/styles/topbar.css` (new)
- `frontend/src/components/Shell.tsx` (join file)
- `frontend/src/main.tsx` (join file)
- `e2e/search.spec.ts` (new)
- `docs/STATUS.md`

## Done when

- [x] Every test listed under `lib/search.test.ts`, `SearchBox.test.tsx` and `e2e/search.spec.ts` in the plan's Proof is written and passes
- [x] The end-to-end tests are written once 2A is in; until then the part is built against the agreed answer shape
- [x] The bar and the list match `docs/changes/multi-user/mockups/final.html` in both modes, with the brand skill loaded
- [x] The bar has no fill of its own and no line across the page (NAV-4)
- [x] The sidebar's theme button still works: it goes in 3B
- [x] `docs/STATUS.md` has its line for phase 2
- [x] `npm run check` passes
- [x] The `reviewer` agent has reviewed phase 2 (it ran, and what it found was fixed)
