# 13: The record

**Part:** 4B in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** The spec, the tech stack note and the status say what was built, and the whole change has been used by hand in a real browser.

**Blocked by:** 12 (part 4A: Deploying)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `docs/spec.md`
- `docs/specs/*.md`
- `docs/TECH_STACK.md`
- `.claude/agents/reviewer.md`
- `docs/STATUS.md`
- `docs/changes/multi-user/backlog.md` (new, if needed)

## Done when

- [x] The whole app has been used in a real browser in both modes, with a clean console, as `docs/specs/testing.md` asks (on SQLite with the stand-in; the table is in `docs/STATUS.md`)
- [x] The spec is corrected wherever the build ended up different
- [x] Each of the intent's six success criteria is checked against the table in the plan's Proof (1 to 5 hold; 6 is not done and waits for Jon's word, as `docs/STATUS.md` says)
- [x] `git diff main` shows no key, password or database address (the only addresses are made-up ones in tests; `research.md` names the Supabase project's public address, noted in `backlog.md`; gitleaks is not installed on this computer's path, so it was not run here)
- [x] `npm run check` passes (248 pytest, 216 Vitest, 86 Playwright; one Playwright test failed on the run before and passed on this one, see `backlog.md`)
- [x] The `reviewer` agent has reviewed phase 4 (run by the orchestrator; its findings were fixed)
