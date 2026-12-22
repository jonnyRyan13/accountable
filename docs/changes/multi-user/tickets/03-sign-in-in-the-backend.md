# 03: Sign-in, in the backend

**Part:** 1C in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** Every route under `/api` refuses a request without a valid sign-in, except the health check and `GET /api/sign-in`. The backend takes the person from the token and keeps its own list of people. The stand-in works when its setting is on.

**Blocked by:** 02 (part 1B: The database)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `backend/app/auth.py` (new)
- `backend/app/rules/people.py` (new)
- `backend/app/routers/session.py` (new)
- `backend/app/main.py` (join file)
- `backend/app/errors.py`
- `backend/tests/conftest.py`
- `backend/tests/helpers.py`
- `backend/tests/test_auth.py` (new)
- `backend/tests/test_people.py` (new)

## Done when

- [x] Every test listed under `test_auth.py` and `test_people.py` in the plan's Proof is written and passes
- [ ] The existing test files pass without being edited: only `conftest.py` signs the client in (not so: `test_seed.py` and `test_validation.py` each build their own client and needed one line to sign it in)
  - Both pass now: `test_seed.py::test_a_new_database_fills_itself_on_startup` and `test_validation.py::test_a_fault_in_the_backend_answers_in_json` each got one line to sign their own `TestClient` in.
- [x] A real token is checked with ES256, the audience, the issuer and keys kept for 600 seconds, as the plan's phase 1C step 2 says
- [x] The tests sign their own tokens; no test reaches the network
- [x] The key client is held on the app, not in a module variable
- [x] Backend side: `uv run ruff format --check`, `uv run ruff check`, `uv run mypy` and `uv run pytest` pass
  - Ruff, mypy and pytest pass.
