# 01: Groundwork

**Part:** 1A in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** The five libraries are installed, the settings are read in one place, and the app refuses to start when the settings are wrong. `npm run dev`, `npm run start` and `npm run seed` read `.env`; the tests never do. Nothing a person sees changes yet.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `pyproject.toml`
- `uv.lock`
- `frontend/package.json`
- `package-lock.json`
- `backend/app/config.py`
- `backend/app/local.py` (new)
- `package.json`
- `.env.example` (new)
- `backend/tests/test_config.py` (new)
- `docs/specs/sign-in.md`
- `docs/specs/technical.md`

## Done when

- [x] Every test listed under `test_config.py` in the plan's Proof is written and passes
- [x] `ACCOUNTABLE_DB` wins over `DATABASE_URL`, proved by a test
- [ ] (`check()` refuses, proved by tests; it is not called at start until part 1C wires it into `main.py`) The app refuses to start in each of the three cases in AUTH-10, with a sentence that names `.env.example`
- [x] A copy of `.env.example` as `.env` gives a working local app on SQLite
- [x] The spec lines in the plan's "Spec lines this plan changes" are written
- [x] No key, password or database address is in any file
- [x] `npm run check` passes (55 of 56 end-to-end tests in the full run; the known flaky `records.spec.ts` Back-button test failed there and passes alone)
