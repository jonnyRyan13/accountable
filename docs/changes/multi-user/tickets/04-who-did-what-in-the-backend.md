# 04: Who did what, in the backend

**Part:** 1G in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** Each organization, contact, deal and activity records who added it, who last changed it and when. A stage change records who made it. A record's page and its timeline carry the names.

**Blocked by:** 03 (part 1C: Sign-in, in the backend)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `backend/app/rules/who.py` (new)
- `backend/app/routers/organizations.py`
- `backend/app/routers/contacts.py`
- `backend/app/routers/deals.py`
- `backend/app/routers/activities.py`
- `backend/app/rules/deals.py`
- `backend/app/rules/timeline.py`
- `backend/app/rules/activities.py`
- `backend/tests/test_who.py` (new)

## Done when

- [x] Every test listed under `test_who.py` in the plan's Proof is written and passes
- [x] A move counts for the deal moved, not for the cards that shifted (WHO-1)
- [x] The lists the tables use carry no names (WHO-2)
- [ ] The existing tests pass unchanged. Not so: one needed a change, `test_undo_of_a_reopen_closes_it_again_as_it_was` in `backend/tests/test_move_undo.py`. It expects an undo to put the whole deal back, and the plan says an undo counts as a change, so `updated_at` moves on. The test now compares everything but `updated_at`.
- [x] Backend side: `uv run ruff format --check`, `uv run ruff check`, `uv run mypy` and `uv run pytest` pass (211 passed)
