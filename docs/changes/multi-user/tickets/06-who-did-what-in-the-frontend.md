# 06: Who did what, in the frontend

**Part:** 1E in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** A record's page reads "Added by Dana Okafor on 7 Dec 2026", with "last changed by" after its first edit. A timeline entry names who. Sample data reads "Sample data".

**Blocked by:** 01 (part 1A: Groundwork)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `frontend/src/lib/who.ts` (new)
- `frontend/src/lib/who.test.ts` (new)
- `frontend/src/api/types.ts`
- `frontend/src/components/RecordParts.tsx`
- `frontend/src/components/Timeline.tsx`
- `frontend/src/pages/OrganizationPage.tsx`
- `frontend/src/pages/ContactPage.tsx`
- `frontend/src/pages/DealPage.tsx`
- `frontend/src/styles/components.css`

## Done when

- [x] Every test listed under `lib/who.test.ts` in the plan's Proof is written and passes
- [x] The initials rule is in `who.ts`, ready for the menu in 3B
- [x] Nothing about who shows in the tables, on the Dashboard or on Pipeline cards
- [x] Frontend side: `npm run lint -w frontend`, `npm run typecheck -w frontend` and `npm run test -w frontend` pass
