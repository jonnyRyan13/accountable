# 02: The database

**Part:** 1B in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** The app keeps its data in Postgres on Supabase when `DATABASE_URL` is set, and in the local SQLite file when it isn't. Migrations make and change the tables when the app starts. `npm run seed` can't replace the team's data by accident.

**Blocked by:** 01 (part 1A: Groundwork)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `backend/app/tables.py`
- `backend/app/db.py`
- `backend/migrations/env.py` (new)
- `backend/migrations/versions/0001_first_tables.py` (new)
- `backend/migrations/versions/0002_people_and_who.py` (new)
- `backend/app/seed.py`
- `backend/tests/test_migrations.py` (new)
- `backend/tests/test_seed.py`

## Done when

- [ ] Every test listed under `test_migrations.py` and `test_seed.py` in the plan's Proof is written and passes
- [ ] The existing tests in `test_seed.py` pass unchanged
- [ ] An SQLite file from before this change is brought up to date and keeps its rows
- [ ] On Postgres, migration 2 turns row level security on for every table, `alembic_version` included
- [ ] The seed leaves `people` alone and, on Postgres, moves each id counter past the sample rows
- [ ] Nothing in this part connects to Supabase
- [ ] Backend side: `uv run ruff format --check`, `uv run ruff check`, `uv run mypy` and `uv run pytest` pass
