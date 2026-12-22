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

- [ ] The whole app has been used in a real browser in both modes, with a clean console, as `docs/specs/testing.md` asks
- [ ] The spec is corrected wherever the build ended up different
- [ ] Each of the intent's six success criteria is checked against the table in the plan's Proof
- [ ] `git diff main` shows no key, password or database address
- [ ] `npm run check` passes
- [ ] The `reviewer` agent has reviewed phase 4
