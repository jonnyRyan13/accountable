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

- [x] Every test listed under `test_migrations.py` and `test_seed.py` in the plan's Proof is written and passes
- [x] The existing tests in `test_seed.py` pass unchanged
- [x] An SQLite file from before this change is brought up to date and keeps its rows
- [x] On Postgres, migration 2 turns row level security on for every table, `alembic_version` included (written, and skipped on SQLite; first run on Supabase 2026-12-22: all 7 tables have it on)
- [x] The seed leaves `people` alone and, on Postgres, moves each id counter past the sample rows (`people` is tested; the id counters are written, and after the first seed on Supabase, 2026-12-22, each counter sits at its table's highest id)
- [x] Nothing in this part connects to Supabase
- [x] Backend side: `uv run ruff format --check`, `uv run ruff check`, `uv run mypy` and `uv run pytest` pass
