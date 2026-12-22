# 07: End-to-end sign-in, and the first run on Supabase

**Part:** 1F in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** The end-to-end tests sign in with the stand-in and prove sign-in and who did what in a real browser. Then, on Jon's word, the app runs against Supabase for the first time.

**Blocked by:** 04 (part 1G: Who did what, in the backend), 05 (part 1D: Sign-in, in the frontend), 06 (part 1E: Who did what, in the frontend)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `playwright.config.ts`
- `e2e/helpers.ts`
- `e2e/sign-in.spec.ts` (new)
- `e2e/who.spec.ts` (new)
- `.claude/agents/ui-check.md`
- `docs/STATUS.md`

## Done when

- [x] Every test listed under `e2e/sign-in.spec.ts` and `e2e/who.spec.ts` in the plan's Proof is written and passes
- [x] The existing end-to-end tests pass unchanged
- [x] `ui-check` has looked at the sign-in screen and one record page, in both modes (`.claude/agents/ui-check.md` is updated; the orchestrator runs the agent)
- [x] **Jon's word first:** `npm run dev` against Supabase makes the tables, and `npm run seed -- --replace-team-data` loads the sample data
- [ ] With a real sign-in, every screen opens and one record of each kind can be added (2026-12-22: a real sign-in worked, and an organization, a contact and a deal were added and carry who added them; an activity was not added)
- [x] The first real token's header says `ES256`, and every table in Supabase has row level security on (read only)
- [x] New sign-ups are switched off in Supabase (`GET <project>/auth/v1/settings` shows `disable_signup: true`)
- [x] `docs/STATUS.md` has its line for phase 1
- [x] `npm run check` passes
- [x] The `reviewer` agent has reviewed phase 1
