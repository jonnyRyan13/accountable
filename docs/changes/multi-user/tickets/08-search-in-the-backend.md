# 08: Search, in the backend

**Part:** 2A in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** `GET /api/search?q=` finds organizations, contacts and deals by part of a name, in any case, the same on SQLite and Postgres.

**Blocked by:** 03 (part 1C: Sign-in, in the backend)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `backend/app/rules/search.py` (new)
- `backend/app/routers/search.py` (new)
- `backend/app/main.py` (join file: one line)
- `backend/tests/test_search.py` (new)

## Done when

- [x] Every test listed under `test_search.py` in the plan's Proof is written and passes
- [x] The answer has the shape agreed in the plan, under "Phase 2: search"
- [x] The route refuses without a sign-in, and the route-walking test in `test_auth.py` covers it without being edited
- [x] Backend side: `uv run ruff format --check`, `uv run ruff check`, `uv run mypy` and `uv run pytest` pass
  - Ruff, mypy and pytest pass.
