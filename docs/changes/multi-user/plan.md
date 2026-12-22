# Plan: sign-in, search and a user menu

This is how to build what `docs/changes/multi-user/intent.md` asks for, as `docs/spec.md` and its area files describe it. The intent wins over the spec, and the spec wins over this plan. Before starting a part, read the intent, `docs/spec.md`, the area files the part names, `docs/changes/multi-user/research.md`, `docs/STANDARDS.md` and the standards file for the part's language.

The layout of the top bar, the search results, the menu and the sign-in screen is `docs/changes/multi-user/mockups/final.html`.

How it works, in short:

```
browser ──token──> FastAPI ──> Postgres on Supabase   (DATABASE_URL set)
   │                  │    └─> local SQLite file      (no DATABASE_URL, and all tests)
   └── signs in with Supabase Auth, or with the stand-in (tests and local SQLite)
```

- **Settings.** `backend/app/config.py` reads them from the environment. `npm run dev`, `npm run start` and `npm run seed` load `.env` first; the tests never do. `ACCOUNTABLE_DB` always wins over `DATABASE_URL`, so a test that names its own SQLite file can never reach Supabase.
- **How the browser learns how to sign in.** It asks the backend: `GET /api/sign-in` answers with either the stand-in's two people or the Supabase address and publishable key. The frontend has no settings of its own, so the built app needs nothing at build time.
- **The token.** The frontend sends `Authorization: Bearer <token>` on every request. The backend checks it in one place, `backend/app/auth.py`, and hands each route the person.
- **The stand-in.** On when `ACCOUNTABLE_STAND_IN=1`. Its tokens are `stand-in:dana` and `stand-in:sam`. The two people are Dana Okafor (`dana@accountable.example`) and Sam Rivera (`sam@accountable.example`).
- **Who did what.** Each write route stamps the row with the person's id. A record's page and its timeline get the names from the `people` table.
- **Tables.** Alembic migrations in `backend/migrations/` make and change them when the app starts. The unit tests still call `create_all`.
- **Theme.** The local storage key stays `accountable-mode`. Its values become `light`, `dark` or `system`; nothing stored means System.

Similar names, spelled out:

| Name | What it is |
|---|---|
| `backend/app/auth.py` | One backend file: checks the token |
| `frontend/src/auth/` | A frontend folder: the sign-in screen and the session |
| `backend/app/routers/search.py` | The search route |
| `backend/app/rules/search.py` | The matching the route calls |
| `frontend/src/lib/mode.ts` | The old light or dark choice. Deleted in phase 3 |
| `frontend/src/lib/theme.ts` | The new Light, Dark or System choice |
| `search()` in `e2e/helpers.ts` | Types in the box above one table (TBL-1). Not the top bar's box |

## 1. Files that change

The work is split into parts. Each part is one ticket for one agent.

- **Inside a phase, no file is in two parts.** Parts of one phase can be built at the same time, once the parts that block them are done.
- **Three join files are edited in more than one phase**, by one named part each time, one after the other: `backend/app/main.py`, `frontend/src/components/Shell.tsx` and `frontend/src/main.tsx`. The spec files are edited by part 1A and again by part 4B. `docs/STATUS.md` gets one line from the last part of each phase: 1F, 2B, 3B and 4B.
- A part that needs a file outside its list stops and says so. It doesn't edit it.
- **The agents share one folder.** Jon makes every commit, so no part works on a branch of its own. While building, a part runs only its own side's checks (backend: ruff, mypy, pytest; frontend: oxlint, tsc, Vitest), because another part's half-built work may be in the folder. The full `npm run check` runs once every part of the phase is in.
- **Each part has a ticket** in `docs/changes/multi-user/tickets/`, with its file list and its checks. The agent ticks its own ticket's boxes when done, and edits no other ticket.

### Phase 1: sign-in and the database

**Part 1A: groundwork.** Alone, first. Blocked by nothing.

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]`, `pyjwt[crypto]` and `alembic` |
| `frontend/package.json`, `package-lock.json` | Add `@supabase/supabase-js` and `@radix-ui/react-dropdown-menu` (the fifth library: see Risks 1) |
| `backend/app/config.py` | `database_url()`, `is_supabase()`, `supabase_url()`, `publishable_key()`, `stand_in_on()`, `load_env_file()` and `check()`, which refuses to start as AUTH-10 says, with a sentence that names `.env.example`. `ACCOUNTABLE_DB` wins over `DATABASE_URL` |
| `backend/app/local.py` (new) | Loads `.env`, then hands over `backend.app.main:app`. Only the npm commands use it |
| `package.json` | `dev` and `seed` go through `.env`. New `start`: build the frontend, then run the app the way Render does |
| `.env.example` (new) | `ACCOUNTABLE_STAND_IN=1`, filled in, so a copy of the file gives a working local app on SQLite. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with no values, and a line saying when to use which |
| `backend/tests/test_config.py` (new) | Unit tests for the settings |
| `docs/specs/sign-in.md`, `docs/specs/technical.md` | The four lines this plan settles: see "Spec lines this plan changes" |

**Part 1B: the database.** Blocked by 1A.

| File | Change |
|---|---|
| `backend/app/tables.py` | `people` table. `created_by`, `updated_at`, `updated_by` on the four record tables. `changed_by` on `stage_changes`. A naming rule for constraints, so migrations can name them |
| `backend/app/db.py` | The engine follows `config.database_url()`: Postgres through psycopg, or SQLite. `migrate()` runs the migrations. `prepare()` is what the app calls at start: migrate, then fill a new local SQLite file with the sample data, and never Supabase |
| `backend/migrations/env.py` (new) | Uses the app's own connection |
| `backend/migrations/versions/0001_first_tables.py` (new) | The five tables as they are on `main` |
| `backend/migrations/versions/0002_people_and_who.py` (new) | The new table and columns. On Postgres only, row level security on every table, `alembic_version` included |
| `backend/app/seed.py` | Empties and refills the tables without dropping them. Leaves `people` alone. Refuses on Supabase without `--replace-team-data`. On Postgres, moves each id counter past the sample rows |
| `backend/tests/test_migrations.py` (new) | Unit tests |
| `backend/tests/test_seed.py` | New tests for the guard. The existing tests stay |

**Part 1C: sign-in, in the backend.** Blocked by 1B.

| File | Change |
|---|---|
| `backend/app/auth.py` (new) | `Person`, and `current_person`: reads the token, checks it (stand-in or Supabase), keeps `people` up to date |
| `backend/app/rules/people.py` (new) | Add or refresh a person. Look up names for a set of ids. The shown name: name, else email |
| `backend/app/routers/session.py` (new) | `GET /api/sign-in` (open to all) and `GET /api/me` |
| `backend/app/main.py` (join file) | `config.check()` and `db.prepare()` at start. Every router except health and `GET /api/sign-in` needs `current_person` |
| `backend/app/errors.py` | The answer for a missing or bad sign-in: 401, "Sign in to carry on." |
| `backend/tests/conftest.py`, `backend/tests/helpers.py` | The stand-in is on. `client` is Dana. A second client, `sam` |
| `backend/tests/test_auth.py`, `test_people.py` (new) | Unit tests |

**Part 1G: who did what, in the backend.** Blocked by 1C. (The letter G is out of order because this part was split from 1C after the plan was first written. It runs before 1F.)

| File | Change |
|---|---|
| `backend/app/rules/who.py` (new) | The values a write adds: who added, who changed and when |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Each write takes the person from `current_person` and passes it on. Each record's page carries the names |
| `backend/app/rules/deals.py` | Stamps the deal on add, edit, move and undo. `changed_by` on a stage change |
| `backend/app/rules/timeline.py`, `backend/app/rules/activities.py` | Each entry carries who |
| `backend/tests/test_who.py` (new) | Unit tests |

**Part 1D: sign-in, in the frontend.** Blocked by 1A. Can be built beside 1B, 1C and 1G.

| File | Change |
|---|---|
| `frontend/src/auth/session.ts` (new) | The one place that knows how sign-in works: asks `GET /api/sign-in`, signs in and out, holds the token, tells the app when it changes. Loads `@supabase/supabase-js` only when the stand-in is off |
| `frontend/src/auth/AuthGate.tsx` (new) | Shows the sign-in screen or the app. Leaves the address alone, so the person lands where they were going |
| `frontend/src/auth/SignIn.tsx` (new) | The screen in two halves. With the stand-in, one button per person |
| `frontend/src/auth/useMe.ts` (new) | The signed-in person, from `GET /api/me` |
| `frontend/src/auth/session.test.ts`, `SignIn.test.tsx`, `AuthGate.test.tsx` (new) | Unit tests |
| `frontend/src/styles/signin.css` (new) | Tokens only |
| `frontend/src/api/client.ts` | Sends the token. A 401 tells the session the sign-in ran out |
| `frontend/src/App.tsx`, `frontend/src/App.test.tsx` | `AuthGate` round the routes. The saved data is cleared on sign-out |
| `frontend/src/main.tsx` (join file) | Import `signin.css` |

**Part 1E: who did what, in the frontend.** Blocked by 1A. Can be built beside 1B, 1C, 1G and 1D.

| File | Change |
|---|---|
| `frontend/src/lib/who.ts`, `who.test.ts` (new) | The "Added by" sentence, "Sample data", and the initials rule |
| `frontend/src/api/types.ts` | The new fields on records and timeline entries |
| `frontend/src/components/RecordParts.tsx` | `AddedBy`, the line under a record's details (REC-2) |
| `frontend/src/components/Timeline.tsx` | Who logged an activity; "by Dana" on a stage change |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | Show `AddedBy` |
| `frontend/src/styles/components.css` | The line's style |

**Part 1F: end-to-end.** Last in the phase. Blocked by 1G, 1D and 1E.

| File | Change |
|---|---|
| `playwright.config.ts` | The tests' backend runs with the stand-in on. Every test starts signed in as Dana |
| `e2e/helpers.ts` | `signedOut` and `signInAs(page, 'Sam')` |
| `e2e/sign-in.spec.ts`, `e2e/who.spec.ts` (new) | The tests in Proof |
| `.claude/agents/ui-check.md` | Sign in with the stand-in first. Read the area files, not only `docs/spec.md` |
| `docs/STATUS.md` | One line: phase 1 is built |

### Phase 2: search

**Part 2A: search, in the backend.** Blocked by 1C.

| File | Change |
|---|---|
| `backend/app/rules/search.py` (new) | The matching: part of a name, any case, five per kind, in name order |
| `backend/app/routers/search.py` (new) | `GET /api/search?q=` |
| `backend/app/main.py` (join file) | One line: include the router |
| `backend/tests/test_search.py` (new) | Unit tests |

**Part 2B: the top bar and the search box.** Blocked by 1F. Can be built beside 2A, against the answer shape below.

| File | Change |
|---|---|
| `frontend/src/components/TopBar.tsx` (new) | The bar: the search box at its left end, and whatever it is given at its right end (NAV-4) |
| `frontend/src/components/SearchBox.tsx`, `SearchBox.test.tsx` (new) | The box and its list, with the keyboard (SEARCH-1 to SEARCH-6) |
| `frontend/src/lib/search.ts`, `search.test.ts` (new) | Splits a name round the match, for the bold part. Moves the mark up and down |
| `frontend/src/api/search.ts` (new) | The request and its types |
| `frontend/src/styles/topbar.css` (new) | Tokens only |
| `frontend/src/components/Shell.tsx` (join file) | Renders `TopBar` above the page |
| `frontend/src/main.tsx` (join file) | Import `topbar.css` |
| `e2e/search.spec.ts` (new) | The tests in Proof |
| `docs/STATUS.md` | One line: phase 2 is built |

The answer from `GET /api/search?q=north`, agreed here so 2A and 2B can be built apart:

```json
{
  "organizations": [{ "id": 5, "name": "Northwind Traders", "detail": "Retail" }],
  "contacts": [{ "id": 7, "name": "Nora North", "detail": "Northwind Traders" }],
  "deals": [{ "id": 31, "name": "Northwind renewal", "detail": "Proposal" }]
}
```

`detail` is an organization's industry, a contact's organization or a deal's stage, and may be empty. An empty or blank `q` gives three empty lists.

### Phase 3: the user menu

**Part 3A: the theme.** Blocked by nothing in this phase.

| File | Change |
|---|---|
| `frontend/src/lib/theme.ts`, `theme.test.ts` (new) | `Theme` is `light`, `dark` or `system`. `readTheme()`, `saveTheme()`, and `followDevice()`, which changes the page when the device's setting changes while System is chosen (THEME-5) |
| `frontend/index.html` | The script before first paint handles `system` and nothing stored |

**Part 3B: the menu.** Blocked by 2B and 3A.

| File | Change |
|---|---|
| `frontend/src/components/UserMenu.tsx`, `UserMenu.test.tsx` (new) | The initials button and the menu, built on `@radix-ui/react-dropdown-menu` (MENU-1, MENU-2) |
| `frontend/src/styles/menu.css` (new) | Tokens only |
| `frontend/src/components/Shell.tsx` (join file) | `UserMenu` at the right end of `TopBar`. `ModeToggle` goes |
| `frontend/src/main.tsx` (join file) | Import `menu.css`. Start `followDevice()` |
| `frontend/src/components/ModeToggle.tsx`, `ModeToggle.test.tsx`, `frontend/src/lib/mode.ts`, `mode.test.ts` | Deleted |
| `frontend/src/styles/base.css` | The sidebar button's styles go |
| `e2e/mode.spec.ts` | Chooses the theme through the menu. Its checks stay |
| `e2e/menu.spec.ts` (new) | The tests in Proof |
| `docs/STATUS.md` | One line: phase 3 is built |

### Phase 4: deploy and finish

**Part 4A: deploying.** Blocked by 3B.

| File | Change |
|---|---|
| `backend/app/built_frontend.py` (new) | Serves `frontend/dist` when it exists. Any address outside `/api` gets the app's page, so a refresh on `/deals/31` works |
| `backend/tests/test_built_frontend.py` (new) | Unit tests |
| `backend/app/main.py` (join file) | One line: mount it, after the routers |
| `render.yaml` (new) | One web service, `plan: free`, `branch: main`, health check `/api/health`, the three Supabase settings with `sync: false` |

**Part 4B: the record.** Last. Blocked by 4A.

| File | Change |
|---|---|
| `docs/spec.md`, `docs/specs/*.md` | Corrected wherever the build ended up different |
| `docs/TECH_STACK.md` | The data is on Supabase, the app on Render |
| `.claude/agents/reviewer.md` | Reads the area files, not only `docs/spec.md` |
| `docs/STATUS.md` | An entry: what was built, how to run it, how to deploy it |
| `docs/changes/multi-user/backlog.md` (new) | "Noticed, not done", if anything is |

Files that should not change: `backend/app/rules/dashboard.py`, `pipeline.py` and `deletes.py`; `backend/app/schemas.py`; the existing end-to-end tests other than `e2e/mode.spec.ts`; `docs/STANDARDS.md`; `.env`. `README.md`, `course/`, `community_contributions/` and `docs/mockups/` are left alone, as always.

### Spec lines this plan changes

Part 1A writes these into the spec, so the later parts read a spec that is right.

| Where | Change |
|---|---|
| AUTH-1 | Two routes answer without a sign-in: `GET /api/health`, so Render can check the app, and `GET /api/sign-in`, so the browser can learn how to sign in. Neither gives out any record |
| AUTH-9, AUTH-10 | The setting is `ACCOUNTABLE_STAND_IN=1`. The two people are Dana Okafor and Sam Rivera |
| SEED-5 | The extra word is `npm run seed -- --replace-team-data` |
| `technical.md`, API | `GET /api/sign-in` and `GET /api/me` |
| `technical.md`, Settings | `ACCOUNTABLE_DB` wins over `DATABASE_URL`. `.env.example` comes with the stand-in switched on |
| `technical.md`, Libraries | A fifth new library: `@radix-ui/react-dropdown-menu`, for the menu |

## 2. Order of work

```
1A ─┬─> 1B ─> 1C ─> 1G ─┬─> 1F ─> 2B ─┐
    ├─> 1D ─────────────┤  (1C) ─> 2A ─┤
    └─> 1E ─────────────┘        3A ──┴─> 3B ─> 4A ─> 4B
```

Each part works test first and passes its own side's checks. `npm run check` passes at the end of every phase, and at the end of any part built alone. The `reviewer` agent runs once at the end of each phase, four times in all, before the next phase starts. `ui-check` runs twice: after 1F and after 3B. Jon makes the commits, one per part, on the `multi-user` branch, as Conventional Commits. Never push.

No part writes to Supabase except through the app's migrations and the guarded seed, and only at the steps marked **Jon's word**.

### Phase 1: sign-in and the database

**1A, groundwork**

1. Check `git branch` shows `* multi-user`, the tree is clean and `npm run check` passes.
2. Add the libraries. Run `npm run check` again.
3. `config.py`, test first. `check()` raises with a plain sentence for each of the three cases in AUTH-10.
4. `local.py`, the three npm commands and `.env.example`.
5. Write the spec lines in the table above.

**1B, the database**

1. Give `tables.py` its naming rule, the `people` table and the new columns. The unit tests still pass, because they use `create_all`.
2. Write migration 1 from the tables on `main`, and migration 2 for the rest. Test first: a database made by the migrations has the same tables and columns as one made by `create_all`.
3. `db.py`: the engine, `migrate()` and `prepare()`. An SQLite file from before this change has tables but no migration record; `migrate()` marks it as being at migration 1, then brings it up to date, so nobody's local data is lost.
4. `seed.py`: empty and refill, the guard, the id counters.

**1C, sign-in, in the backend**

1. `auth.py`, test first, with the stand-in only. Every existing test goes red (401), then green once `conftest.py` signs the client in.
2. The real check: PyJWT with the project's public keys, `algorithms=["ES256"]`, `audience="authenticated"`, the issuer `SUPABASE_URL` plus `/auth/v1`, keys kept for 600 seconds. The key client is made once at start and held on the app, not in a module variable. The tests sign their own tokens with a key pair made in the test, so nothing leaves the computer.
3. `people.py` and `session.py`. A person's name is `user_metadata.name` from the token when it is there, else nothing, and the email shows.

**1G, who did what, in the backend**

1. `who.py`, then each write route in turn: organizations, contacts, deals (add, edit, move, undo), activities. One test file, `test_who.py`, grows with each.
2. Names on record pages and timeline entries.

**1D, sign-in, in the frontend**

1. `session.ts`, test first, against the stand-in answer of `GET /api/sign-in`.
2. `SignIn.tsx` and `signin.css`, from the mockup, in both modes.
3. `AuthGate.tsx`, `client.ts` and `App.tsx`.
4. The Supabase path in `session.ts`: `signInWithPassword`, the saved session, the token refreshed by the library. Unit-tested with the library replaced, because it is outside the system.

**1E, who did what, in the frontend**

1. `who.ts`, test first.
2. The types, `AddedBy`, the timeline, the three pages.

**1F, end-to-end**

1. `playwright.config.ts` and `e2e/helpers.ts`. The existing end-to-end tests pass unchanged.
2. `e2e/sign-in.spec.ts` and `e2e/who.spec.ts`.
3. `ui-check.md`. Run `ui-check` on the sign-in screen and one record page, in both modes.
4. **Jon's word.** With Jon's `.env` holding the three Supabase settings, run `npm run dev`. The migrations make the tables in Supabase. Then `npm run seed -- --replace-team-data`. Jon signs in with a real account, and every screen is opened once. This is the first time the code meets Postgres: see Risks 2.
5. Read the first real token's header: `alg` should be `ES256`. Check through the read-only Supabase connection that every table has row level security on. Check that new sign-ups are switched off in Supabase (`GET <project>/auth/v1/settings` shows `disable_signup: true`).

### Phase 2: search

**2A, search, in the backend**

1. `rules/search.py`, test first. Lower both sides and escape `%` and `_` in what was typed.
2. The route, and its line in `main.py`.

**2B, the top bar and the search box**

1. `lib/search.ts`, test first.
2. `SearchBox.tsx` as a combobox with a list (`role="combobox"` and `role="listbox"`), test first, against the agreed answer shape. It asks the backend 200 ms after the last key, and ignores an answer that is older than what is typed now.
3. `TopBar.tsx`, `topbar.css`, `Shell.tsx`. Until phase 3, the right end of the bar is empty and the sidebar button stays.
4. `e2e/search.spec.ts`, once 2A is merged.

### Phase 3: the user menu

**3A, the theme**

1. `theme.ts`, test first. `ModeToggle` still uses `mode.ts`, so nothing breaks.
2. The script in `index.html`. It repeats the key's name and the rule; a comment in each file points at the other.

**3B, the menu**

1. `UserMenu.tsx`, test first, from the mockup.
2. Into `Shell.tsx`. Delete `ModeToggle`, `mode.ts` and their tests and styles.
3. `e2e/mode.spec.ts` and `e2e/menu.spec.ts`.
4. Run `ui-check` on every screen, with the menu and the search list open, in both modes.

### Phase 4: deploy and finish

**4A, deploying**

1. `built_frontend.py`, test first, with a made-up `dist` folder.
2. `render.yaml`. The build command installs both sides and builds the frontend. The start command is uvicorn on `0.0.0.0` and `$PORT`; the migrations run inside the app's start.
3. **Jon's word.** `npm run start` with Jon's `.env`: the built app, on this computer, signed in against Supabase (success criterion 6).
4. **Jon's steps, not an agent's.** Create the service in Render from `render.yaml`, enter the three settings, merge to `main`.

**4B, the record**

1. Use the whole app in a real browser, as `docs/specs/testing.md` asks, in both modes, with a clean console.
2. Correct the spec, then `TECH_STACK.md`, `reviewer.md`, `STATUS.md` and `backlog.md`.
3. Run `npm run check` one last time.

## 3. Risks

1. **A fifth library.** The intent allows four, "unless the plan makes the case for one". The case: the menu needs the keyboard rules in MENU-2, and `@radix-ui/react-dropdown-menu` gets focus, arrow keys and Escape right. The app already uses four Radix parts. Without it, part 3B would write the menu by hand, about 80 lines and its own keyboard tests. Jon agreed on 22 December 2026. The search list is written by hand, with no library.
2. **The tests never run on Postgres.** Every test uses SQLite, so a fault that only Postgres has is found by hand, at phase 1F step 4. Known differences: the order of names (Postgres sorts by its own rules, SQLite by letter codes), upper and lower case for letters outside A to Z, and id counters. Search lowers both sides and sorts in Python to stay the same on both (SEARCH-7).
3. **The sample data's ids.** The seed writes its own ids. Postgres doesn't notice, so the next record added would clash with an id already used. The seed moves each counter on, and phase 1F step 4 adds one record of each kind to prove it.
4. **`alembic_version` is a table too.** Supabase shows every table in `public` to the browser's key unless it is locked. Migration 2 locks it with the rest, and phase 1F step 5 checks.
5. **Reaching Supabase by accident.** `.env` on this computer holds the team's database. Three locks: the tests never load `.env`; `ACCOUNTABLE_DB` wins over `DATABASE_URL`; the seed refuses without its extra word. `test_config.py` proves the second with `DATABASE_URL` set.
6. **The stand-in left on.** It lets anyone in with no password. `check()` refuses to start with it on and Supabase as the database, and `render.yaml` never sets it.
7. **Parts in one folder at once.** A half-built part can break the other side's full check, which is why a part runs only its own side's checks until the phase is whole. Two parts on the same side at once (1D and 1E, both frontend) may see each other's type errors for a while; each fixes only its own files.
8. **Every existing test changes at once.** In 1C nearly every one of the 11 backend test files goes red until the client signs in. The fix belongs in `conftest.py` alone; a test file that needs editing is a sign the route's behaviour changed by mistake.
9. **End-to-end requests made straight to the API.** 13 lines in three spec files call `page.request` with no token. `playwright.config.ts` adds the stand-in's header to every request. If that header collides with the app's own, the fallback is a helper in `e2e/helpers.ts` and those 13 lines change, which this plan otherwise avoids.
10. **An old local database.** A developer's SQLite file predates migrations. `migrate()` handles it (1B step 3), with a test. If it goes wrong, `npm run seed` makes a fresh file.
11. **A person has no name.** Supabase's dashboard has no box for one (`research.md`, section 2), so everyone shows by email until a later change adds a way. The code reads the name when it is there. This is known limit 31.
12. **A removed person can still get in for up to an hour.** Their token stays good until it runs out, because the backend checks it without asking Supabase. Known limit; the intent chose this.
13. **The key fetch blocks.** Fetching the public keys is a blocking call with a 30 second limit. The plan sets it to 5 seconds, and a failed fetch answers 503 with "Accountable can't check your sign-in. Try again in a moment."
14. **Render's free plan.** The first visit after 15 idle minutes waits about a minute, and the health check may fail while the app wakes. Whether Node's version can be pinned in a Python service is not settled; 4A pins it in `package.json` and checks the build log.
15. **The wrong theme for a moment.** System needs the device's setting before first paint. The script in `index.html` reads it, and an end-to-end test holds the app's own script back to prove it, as `e2e/mode.spec.ts` does today.
16. **Two agents, one file.** The parts are drawn so it can't happen inside a phase. The three join files are the weak spot: each later part rebases on the merged phase before it touches one.
17. **Speed of the unit tests.** Migrations and key pairs are slower than the rest. Only two tests run the migrations and one key pair is shared by a test file, so every test stays under a second.

## 4. Proof

The change is done when all of this holds.

### The intent's success criteria

| | Criterion | Proved by |
|---|---|---|
| 1 | `npm run check` passes and never touches Supabase | The run itself, once with and once without the settings in `.env`; `test_config.py` |
| 2 | Signed out, nothing shows and every route refuses | `test_auth.py`; `e2e/sign-in.spec.ts` |
| 3 | Every record and activity shows who added it | `test_who.py`; `e2e/who.spec.ts` |
| 4 | Search finds each kind by part of a name, in any case | `test_search.py`; `e2e/search.spec.ts` |
| 5 | The theme is remembered, System follows the device, a new browser starts on System | `theme.test.ts`; `e2e/menu.spec.ts` |
| 6 | The built app runs here as on Render, against Supabase | By hand, phase 4A step 3 |

### Unit tests, backend (pytest)

`test_config.py`

- With nothing set, the database is the local SQLite file.
- `DATABASE_URL` set gives Postgres through psycopg.
- `ACCOUNTABLE_DB` set wins, with `DATABASE_URL` set too.
- `check()` refuses with neither the stand-in nor the Supabase settings.
- `check()` refuses with the stand-in on and `DATABASE_URL` set.
- `check()` passes with the stand-in on and SQLite, and with all three Supabase settings.
- `load_env_file()` reads a file, leaves a setting that is already set, and does nothing when the file is missing.

`test_migrations.py`

- A database made by the migrations has the same tables, columns and constraints as one made by `create_all`.
- An SQLite file with the old five tables and no record is brought up to date, and keeps its rows.

`test_seed.py` (added)

- The seed refuses when the database is Supabase and the word is missing, and changes nothing.
- The sample rows have nobody as who added them.
- The seed leaves the `people` table as it was.

`test_auth.py`

- Every route under `/api` except health and `GET /api/sign-in` answers 401 with no token. The test walks the app's own list of routes, so a new route can't be missed.
- A stand-in token is refused when the stand-in is off.
- A token signed by the test's key is accepted: right audience, issuer and time.
- Refused: out of date, wrong audience, wrong issuer, signed by another key, signed with `HS256`, no `sub`.
- The person comes from the token. An id put in the request's body or address is ignored.
- `GET /api/sign-in` gives the two stand-in people when the stand-in is on, and the Supabase address and publishable key when it is off.
- `GET /api/me` gives the person's name and email.

`test_people.py`

- A first request adds the person. A later one with a new name changes it.
- The shown name is the name, or the email when there is no name.
- A record still carries a person's name when they no longer sign in.

`test_who.py`

- Adding an organization, a contact, a deal and an activity records who, with no "last changed".
- Editing each records who changed it and when, and keeps who added it.
- Sam's edit of Dana's record shows both.
- A "Done" tick on a follow-up counts as a change to the activity.
- A move on the pipeline counts for the deal moved, not for the cards that shifted. An undo counts too.
- A stage change records who, from an edit and from a move.
- A record's page and its timeline carry the names. The tables' lists don't.

`test_search.py`

- Part of a name finds an organization, a contact and a deal.
- Upper, lower and mixed case give the same answer.
- Won and Lost deals are found.
- An email, a phone number and notes are not matched.
- At most five of each kind, in name order.
- Each result carries its detail: industry, organization or stage.
- `%` and `_` are matched as themselves.
- A blank search gives three empty lists.

`test_built_frontend.py`

- With a `dist` folder, `/` and `/deals/31` give the app's page, and a file in it is served.
- An unknown address under `/api` still answers 404 in JSON.
- With no `dist` folder, the app starts as it does today.

### Unit tests, frontend (Vitest)

`lib/who.test.ts`

- "Added by Dana Okafor on 7 Dec 2026", and with "last changed by" once there is an edit.
- Nobody recorded reads "Sample data".
- Initials: "Dana Okafor" gives DO, "Dana" gives D, "Mary Jane Smith" gives MS, `sam@accountable.example` gives SA.

`auth/session.test.ts`, `SignIn.test.tsx`, `AuthGate.test.tsx`

- With the stand-in, there is one button per person and no password field.
- Without it, there are the email and password fields, "Sign in" and the forgotten-password line.
- An empty field is reported beside it. A refused sign-in reads "Email or password is wrong." An unreachable service reads the message in AUTH-3.
- Signed out, the gate shows the sign-in screen and none of the app. Signed in, it shows the app at the same address.
- A 401 from the API shows the sign-in screen again.
- Signing out clears the token and the saved data.

`lib/search.test.ts`, `SearchBox.test.tsx`

- A name splits round the match, in any case, and whole when there is no match.
- The mark moves down and up and stops at each end.
- Typing shows groups in the order Organizations, Contacts, Deals; a kind with none isn't listed.
- The first result is marked. Enter opens it, closes the list and clears the box. Escape closes the list.
- Nothing found reads "No matches."
- An answer for an older search is ignored.

`lib/theme.test.ts`

- Nothing stored is `system`. `light`, `dark` and `system` are read back. Anything else is `system`.
- A `dark` left by the old button is read as `dark`.
- `saveTheme('system')` follows the device: dark when the device is dark.
- A change of the device's setting changes the page while System is chosen, and not while Light or Dark is.
- Blocked local storage doesn't throw.

`UserMenu.test.tsx`

- The button shows the initials. The menu shows "Signed in as" with the name, or the email.
- Three theme rows with a tick on the current one. Choosing one saves it.
- "Sign out" signs out.
- Enter opens it, the arrow keys move through it, Escape closes it.

### End-to-end tests (Playwright)

Each test checks the console for errors. All use the stand-in and the tests' own SQLite file.

`e2e/sign-in.spec.ts`

1. Signed out, `/`, `/deals` and a record's address each show the sign-in screen and no sidebar.
2. Signing in as Dana from `/pipeline` lands on `/pipeline`.
3. A refresh keeps Dana signed in.
4. Signed out, a request to `/api/deals` is refused.
5. The sign-in screen follows the theme, in both modes.

`e2e/who.spec.ts`

1. Dana adds an organization; its page reads "Added by Dana Okafor" with today's date.
2. Sam edits it; the page adds "last changed by Sam Rivera".
3. Dana logs a call on a deal and moves it; the timeline names Dana on both entries.
4. A record from the sample data reads "Sample data".
5. The Organizations table and a Pipeline card show no names.

`e2e/search.spec.ts`

1. Part of a name, typed in lower case, finds an organization, a contact and a deal.
2. Clicking a result opens its page and clears the box.
3. Arrow down twice and Enter opens the third result. Escape closes the list.
4. Nonsense reads "No matches."
5. The box is on every screen, and the list follows the theme in both modes.

`e2e/menu.spec.ts`

1. The button shows DO for Dana. The menu shows her name.
2. A fresh browser has the tick on System, and the page follows a dark device and a light one.
3. Choosing Dark, then reloading, keeps Dark. The same for Light.
4. With System chosen, changing the device's setting changes the page without a reload.
5. A browser holding the old button's `dark` opens dark, with the tick on Dark.
6. "Sign out" shows the sign-in screen, and Back doesn't bring the app back.
7. The menu opens, moves and closes with the keyboard.

`e2e/mode.spec.ts` keeps its nine checks, choosing the theme through the menu. The other existing end-to-end tests pass unchanged.

### Checked by hand

- **Against Supabase:** phase 1F steps 4 and 5, and phase 4A step 3.
- **Both modes by eye:** phase 4B step 1, against `docs/specs/look-and-feel.md` and the brand skill.
- **No secret in the repo:** `git diff main` shows no key, password or database address, and gitleaks passes.
- **`git diff --stat main`** shows no change to the files listed as not changing.
