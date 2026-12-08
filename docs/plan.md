# Plan: building the Accountable MVP

This is how to build what `docs/spec.md` describes, which delivers `docs/intent.md` on the stack in `docs/TECH_STACK.md`. The layouts of the dashboard and the pipeline are `docs/mockups/final-dashboard.html` and `docs/mockups/final-pipeline.html`.

The intent wins over the spec, and the spec wins over this plan. IDs such as DEAL-2 or PIPE-9 are the spec's requirements. A fresh session builds from this plan, so it says everything that session needs beyond the intent, the spec, the tech stack and the two mockups. No code exists yet.

## How to work

These rules apply to every phase.

- **Read first.** Before phase 0, read `docs/intent.md`, `docs/spec.md`, `docs/TECH_STACK.md`, this plan, and both final mockups with their screenshots. At the start of each phase, read that phase's section again.
- **Run straight through.** Do the phases in order, 0 to 8, without stopping to ask for approval between them.
- **Tests in the phase, not at the end.** For backend rules, write the failing pytest first, then the code. For screens, write the Vitest and Playwright tests in the same phase as the screen. `npm test` passes before a phase ends.
- **The look.** Use the `brand` skill for anything visible. After each phase with a screen, open it with the Playwright MCP server, compare it with the spec's section 4 (and with the mockup, for the dashboard and the pipeline), and fix what differs.
- **After each phase.** Update `docs/STATUS.md` (see below), then commit everything on the `mvp` branch with the message `Build: phase N, <title>`. Check `git branch` shows `* mvp` before the first commit. Never push.
- **A gap or mistake in the spec.** Choose the simplest answer that fits the intent, correct `docs/spec.md` in the same phase, and add a line under "Changes made during the build" in `docs/STATUS.md`. Carry on.
- **Python.** Add packages with `uv add` (and `uv add --dev`), run Python with `uv run`. No raw SQL: SQLAlchemy Core only.
- **Every command works on Windows, Mac and Linux.** No shell-specific syntax in npm scripts; pass settings to processes through Playwright's `env` option or through code, not `VAR=x command`.
- **Leave alone:** `README.md`, `course/`, `community_contributions/`, `AGENTS.md`, and `docs/mockups/` apart from the one change in phase 0.

`docs/STATUS.md` during the build has three parts: **How to run** (from phase 1 on), **Done so far** (one line per finished phase), and **Changes made during the build**.

### Before the build session starts (for the project owner)

`.claude/settings.json` has no permission rules, so the build will pause to ask about each new kind of command. To let it run unattended, allow its routine commands first: `npm`, `npx`, `uv`, `node`, `git add`, `git commit`, `git status`, `git diff`, `git log`, and the Playwright MCP tools. The `/update-config` skill writes the rules in the right form.

## 1. Files that change

### Existing files

| File | Change |
|---|---|
| `docs/intent.md`, `docs/spec.md`, `docs/mockups/final-dashboard.html` and `.png` | Phase 0 only |
| `docs/STATUS.md` | After every phase |
| `.gitignore` | Already ignores `node_modules`, `dist`, `.venv`, `*.db`, Playwright output. Add nothing unless a new kind of generated file appears |

### New files: root

| File | Purpose |
|---|---|
| `package.json` | npm workspace with `frontend/`; scripts `dev`, `test`, `seed`; dev dependencies `concurrently` and `@playwright/test` |
| `pyproject.toml`, `uv.lock`, `.python-version` | Python 3.12 project. pytest settings: `testpaths = ["backend/tests"]`, `pythonpath = ["."]` |
| `playwright.config.ts` | End-to-end settings (phase 1) |

### New files: `backend/`

| File | Purpose |
|---|---|
| `app/main.py` | The FastAPI app; creates and seeds the database when it is new; includes the routers |
| `app/config.py` | Database path from the `ACCOUNTABLE_DB` environment variable, default `backend/data/accountable.db` |
| `app/clock.py` | `today()` and `now()`. Every date rule calls these, so tests can replace them |
| `app/db.py` | Engine and connection helper; turns on SQLite foreign keys |
| `app/tables.py` | The five tables in the spec's section 5, as SQLAlchemy Core `Table` objects |
| `app/stages.py` | The six stages in order, which are open, and each one's usual probability (DEAL-1) |
| `app/schemas.py` | Pydantic models for requests and responses, with the validation in the spec's section 2 |
| `app/rules/deals.py` | Stage changes, close dates, reopening, late check, positions, move and undo |
| `app/rules/deletes.py` | What a delete takes with it, the counts for the dialog, and the delete itself in one transaction |
| `app/rules/dashboard.py` | Every figure on the dashboard |
| `app/routers/` | `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` |
| `app/seed.py` | The sample data; runnable as `uv run python -m backend.app.seed` |
| `tests/` | pytest files named in Proof; `conftest.py` gives each test an empty temporary database and a fixed clock |

### New files: `frontend/`

Made with Vite's `react-ts` template, demo files removed.

| Path | Purpose |
|---|---|
| `vite.config.ts` | Proxies `/api` to the backend; the target comes from `VITE_API_TARGET`, default `http://127.0.0.1:8000`. Holds the Vitest settings (jsdom) |
| `src/styles/tokens.css`, `src/styles/base.css` | The brand tokens and base styles. Start from `docs/mockups/shared.css`, which already has them |
| `src/api/` | `client.ts` (fetch wrapper, errors), `types.ts`, and TanStack Query hooks per record kind |
| `src/lib/` | `money.ts`, `dates.ts`, `deals.ts` (late check), `board.ts` (column and board totals), `tableState.ts` (search, sort, filter and page in the address) |
| `src/components/` | `Shell`, `DataTable`, `FormDialog`, `DeleteDialog`, `Toast`, `StageTag`, `Money`, `Timeline`, `ActivityForm`, `States` (loading, empty, error, deleted record) |
| `src/pages/` | `Dashboard`, `Organizations`, `OrganizationPage`, `Contacts`, `ContactPage`, `Deals`, `DealPage`, `Pipeline`, and the form for each record kind |
| `src/**/*.test.ts(x)` | Vitest files named in Proof |

Libraries, as in the spec's section 5: React Router, TanStack Query, TanStack Table, Recharts, dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`), Radix UI primitives (Dialog, Select, Checkbox, Toast), and the Fontsource packages for Instrument Sans, Instrument Serif and JetBrains Mono. Plain CSS files with the tokens; no CSS framework.

### New files: `e2e/`

`smoke.spec.ts`, `tables.spec.ts`, `records.spec.ts`, `pipeline.spec.ts`, `activities.spec.ts`, `dashboard.spec.ts`, and `global-setup.ts`.

## 2. Order of work

### Phase 0: Bring the documents in line

Goal: the intent, the spec and the dashboard mockup agree before anything is built.

1. **Dashboard layout.** The project owner chose a bottom row of 50 / 25 / 25: the funnel takes half, follow-ups a quarter, recent activity a quarter. `docs/mockups/final-dashboard.html` still stacks the two lists beside the funnel. Change its bottom row to `2fr 1fr 1fr`, and make the rows of the two lists compact so they fit a quarter-width panel at 1280 px: the date goes under the text, and an activity's type tag goes above its text. Recent activity shows six entries. Retake `final-dashboard.png` with the Playwright MCP server at 1440 px wide, and look at it at 1280 px too. The mockups need serving over HTTP for that: `python -m http.server` in `docs/mockups/` on a spare port, stopped afterwards.
2. **Spec.** In `docs/spec.md`, change the dashboard's layout sentence to the 50 / 25 / 25 row, and DASH-5 to the latest six entries.
3. **Intent.** In `docs/intent.md`, the Pipeline bullet and success criterion 4 say "one column per stage" and "the Won and Lost columns". Reword them so each open stage has a column and Won and Lost share one, as two boxes. Then remove the sentence in the spec's concern 14 that says the intent hasn't been changed, and reword the spec's introduction so it no longer calls this a departure.

Done when the three documents and the mockup say the same thing, and `docs/STATUS.md` notes it. Commit as `Build: phase 0, documents in line`.

### Phase 1: Skeleton and the three commands

Goal: the whole stack runs end to end, with one test of each kind, before any feature.

1. **Python.** `uv init --bare`, pin Python 3.12, `uv add fastapi "uvicorn[standard]" sqlalchemy`, `uv add --dev pytest httpx`. Add the pytest settings to `pyproject.toml`.
2. **Backend.** `app/main.py` with `GET /api/health` returning `{"status": "ok"}`; `config.py`; `clock.py`.
3. **Frontend.** `npm create vite@latest frontend -- --template react-ts`; remove the demo content; add Vitest with jsdom and Testing Library; add the Fontsource packages and import them once; add `tokens.css` and `base.css`; set up the `/api` proxy. The page shows the Accountable name.
4. **Root `package.json`.** `"workspaces": ["frontend"]` and:
   - `dev`: `concurrently -k -n api,web "uv run uvicorn backend.app.main:app --reload --port 8000" "npm run dev -w frontend"`
   - `test`: `uv run pytest && npm run test -w frontend && playwright test`
   - `seed`: `uv run python -m backend.app.seed`
5. **`playwright.config.ts`.** `testDir: 'e2e'`, `channel: 'chrome'`, `workers: 1`, `reuseExistingServer: false`. Two `webServer` entries, with settings passed through `env`: the backend on port 8001 with `ACCOUNTABLE_DB=backend/data/e2e.db`, and Vite on port 5174 with `VITE_API_TARGET=http://127.0.0.1:8001`. `global-setup.ts` deletes the e2e database so each run starts from fresh sample data. The tests never use ports 8000 or 5173 or the real database.
6. **One test of each kind.** pytest: `/api/health` answers. Vitest: the app renders its name. Playwright `smoke.spec.ts`: `/` shows "Accountable".
7. **`docs/STATUS.md`.** Write "How to run": the needed versions (Node 24 or later, uv), `npm install`, `uv sync`, then the three commands and the address to open.

Covers GEN-3 (fonts served by the app) and the commands in `docs/TECH_STACK.md`.

Done when `npm run dev` starts both servers and the page loads at `http://localhost:5173`; `npm test` runs all three kinds of test and passes; `uv run pytest` works from the repo root.

### Phase 2: Database, sample data and the rules

Goal: every rule in the spec's section 2 works and is tested through the API, with no screens yet.

1. **Tables.** The five tables in the spec's section 5. `deals` keeps `expected_close_date` and `closed_on` as separate columns, plus `stage_before_close` and `position`. `activities` has a check that exactly one of `contact_id` and `deal_id` is set. The database is created on startup when the file is missing, then seeded.
2. **Deal rules** in `rules/deals.py`, each test-first:
   - Changing stage sets the probability to the new stage's usual one (DEAL-1, DEAL-2) and writes a `stage_changes` row (DEAL-7).
   - Moving to Won or Lost sets `closed_on` to today and `stage_before_close` to the stage it left. `expected_close_date` is left as it was (DEAL-3).
   - Moving back to an open stage clears `closed_on` and `stage_before_close` (DEAL-4).
   - The deal's close date in responses is `closed_on` when closed, otherwise `expected_close_date`. `is_late` is true for an open deal whose expected date is before today (DEAL-5).
   - Changing the organization clears a main contact from another organization; a main contact must belong to the deal's organization (DEAL-6).
   - Probability can't be edited on a Won or Lost deal.
   - `position` is a whole number per stage, 0 at the top. A new deal goes to position 0 and the rest shift down.
3. **Delete rules** in `rules/deletes.py`, test-first (DEL-1 to DEL-3). One function works out the full set of records a delete removes; the preview counts it and the delete removes it in one transaction, so the dialog's counts can't differ from what happens.
4. **API.** The list, get, add, edit, delete and delete-preview routes in the spec's API table for organizations, contacts and deals; add, edit and delete for activities. List responses carry what the tables need (an organization's contact count, open-deal count and open value; a contact's organization name; a deal's organization and contact names, `close_date` and `is_late`). Validation errors come back as 422 with a message per field.
5. **Follow-ups.** A helper that marks a follow-up overdue or coming up (ACT-1), used later by the dashboard and the timelines.
6. **Sample data** in `seed.py` (SEED-1 to SEED-4): fixed lists of names, with every date worked out from `clock.today()`. Each deal gets the `stage_changes` rows that explain its stage, and each Lost deal its `stage_before_close`. Won and Lost deals fall in each of the last six months, with some older than 30 days. Running the module replaces the database.

Covers DEAL-1 to DEAL-7, ACT-1, DEL-1 to DEL-3, SEED-1 to SEED-4, GEN-2.

Done when the pytest files for this phase pass, a new database fills itself on startup, and `npm run seed` resets it.

### Phase 3: Shell, Organizations and Contacts

Goal: the app's frame and its shared table, with two complete tables.

1. **Shell.** The Midnight sidebar with the name, the tagline in Instrument Serif and the five links; the current one has the Sea Green pill. Routes for every address in NAV-2. Pages not built yet show their title only.
2. **`DataTable`.** One component on TanStack Table for all three tables: search box, sortable headings with a direction mark, 25 rows a page, the "18 of 64 contacts" count, the no-match message with "Clear search". Search, sort, filter and page live in the address through `tableState.ts`.
3. **`FormDialog` and the two forms.** Add and edit in a Radix Dialog. Mistakes show in words beside the field, from the form's own checks and from the server's 422.
4. **`DeleteDialog`.** Fetches the delete preview, names the record, lists the counts, leaves out kinds with none, focuses Cancel, closes on Escape.
5. **States.** Loading, empty (with an add button), backend unreachable, and "This record was deleted" for a missing record.
6. **`Money` and dates.** `USD 48,000`, the short forms `USD 48K` and `USD 1.2M` with the full figure in a `title`, and `7 Dec 2026`.
7. **Organizations and Contacts tables** with the columns in the spec, and the status filter with counts on Contacts.

Covers NAV-1 to NAV-3, TBL-1 to TBL-6, CON-1, DEL-4, DEL-5, GEN-1, GEN-4 to GEN-8.

Done when both tables can add, find, sort, edit and delete, the changes survive a refresh, and `tables.spec.ts` passes for both.

### Phase 4: Deals and the record pages

Goal: the third table, and a page for each record.

1. **Deals table** with its columns, the stage filter (All, Open, Won, Lost, each stage), `StageTag` in the stage's color with its name, and the "Late" tag with the date in Raspberry. The deal form picks the organization first, then offers that organization's contacts.
2. **Record pages.** Organization: details, its contacts, its deals, and buttons that add a contact or a deal already set to it. Contact: details, a link to the organization, the deals they are the main contact on. Deal: details, links to its organization and contact. Each has the "Deals / Northwind renewal" trail, Edit, and Delete that returns to the table. Leave room for the timeline, which comes in phase 6.

Covers DEALS-1 to DEALS-3, ORG-1, CON-2, REC-1.

Done when `tables.spec.ts` passes for deals and `records.spec.ts` passes.

### Phase 5: The pipeline board

Goal: the board in `docs/mockups/final-pipeline.html`, with dragging, live totals and undo.

1. **`GET /api/pipeline`.** The four open stages with their deals in position order, each with count, total value and expected revenue; Won and Lost with the deals closed in the last 30 days, their count and value, and the count of older ones; the board's open total, expected revenue and open count.
2. **`POST /api/deals/{id}/move`** with `{stage, index}`. Applies the deal rules, renumbers the column, and returns the deal with an `undo` object: its earlier stage, index, probability, dates, `stage_before_close`, and the id of the `stage_changes` row it wrote.
3. **`POST /api/deals/{id}/undo-move`** takes that object back, restores every field and the position, and deletes that `stage_changes` row.
4. **The board** with dnd-kit: four sortable columns and a fifth holding the Won and Lost boxes, each box its own drop target that lights up under a dragged card. Columns are at least 232 px wide and the board scrolls sideways. Use the pointer sensor with a small distance before a drag starts, so a click still opens the deal, and the keyboard sensor for PIPE-8.
5. **Summary panel and headings** as in the mockup: the three open figures, the bar split by stage with its legend, a heading panel per column. `board.ts` works the figures out from the cards on screen, so they change the moment a card is dropped.
6. **Saving.** A drop updates the screen at once, then calls the move route. If it fails, the card goes back and a message says the move wasn't saved (PIPE-10).
7. **Undo.** After a move to another stage, a message such as "Northwind renewal moved to Won" shows for eight seconds with Undo (PIPE-9). A move within one column shows none.
8. **Add deal** in each open column and in the Won and Lost boxes, with the stage already set; "23 older deals" links to the Deals table filtered to that stage.

Covers PIPE-1 to PIPE-10.

Done when `pipeline.spec.ts` passes and the board matches the mockup at 1600 px and scrolls sideways at 1280 px.

### Phase 6: Activities and timelines

Goal: logging what happened, and seeing it.

1. **Timeline data.** The deal's page returns its activities and stage changes as one list, newest first. The contact's page returns the activities logged on the contact plus the activities and stage changes of every deal they are the main contact on; entries from a deal carry the deal's name and id.
2. **`Timeline` and `ActivityForm`.** The form sits above the list: type, description, when (defaults to now), optional follow-up date. Entries show type, description and when; a stage change reads "Moved from Proposal to Negotiation"; an entry from a deal links to it. A follow-up shows its date and a Done checkbox, with an "Overdue" tag when it is.
3. **Edit and delete** on each activity; delete asks first, with no counts (DEL-6). Stage changes have neither.

Covers TIME-1 to TIME-3, CON-3, DEL-6.

Done when `activities.spec.ts` passes.

### Phase 7: The dashboard

Goal: the dashboard in `docs/mockups/final-dashboard.html`, with figures that match the data.

1. **`rules/dashboard.py`**, test-first:
   - The four figures, with last month's revenue and won count for the comparison.
   - Six months, this one and the five before, each with revenue won, deals won and deals lost, by the month of `closed_on`.
   - The funnel: each deal reaches a stage. An open deal reaches its current stage; a Won deal reaches Won; a Lost deal reaches its `stage_before_close`. A stage's value is the total value of the deals that reach it or a later one, for New, Qualified, Proposal, Negotiation and Won.
   - Recent activity: the latest six activities and stage changes together.
   - Follow-ups not done: overdue, oldest first, then coming up, soonest first.
2. **`GET /api/dashboard`** returns all of it in one response.
3. **The page.** Four figure panels, the open pipeline one linking to `/pipeline`. The revenue line chart and the won-and-lost bar chart with Recharts: flat fills, the soft fade under the line, labelled axes, tooltips with the full figure, and a sentence for screen readers. The funnel as hand-written SVG, as in the mockup: five centered bands whose widths follow the values, names and values beside them, and the share-won line below. Then follow-ups and recent activity. Bottom row 50 / 25 / 25.
4. **Follow-ups panel.** The counts in its heading, a Done checkbox that removes the row, links to the contact or deal, and scrolling inside the panel when the list is long.
5. **Fresh figures.** The page refetches when it opens and after a change made on it (DASH-7).

Covers DASH-1 to DASH-8.

Done when `test_dashboard.py` and `dashboard.spec.ts` pass and the page matches the mockup at 1440 px and holds together at 1280 px.

### Phase 8: Polish and the walk-through

Goal: the intent's eight success criteria, checked in a real browser.

1. **Finish.** A visible focus ring on every control; movement of 150 ms that stops under reduced motion; no text cut off at 1280 px; no call to any outside address (fonts included).
2. **Walk-through.** Reset the data with `npm run seed`, start the app, and use the Playwright MCP server to go through each success criterion in `docs/intent.md` the way a salesperson would: every section and every action. Watch the console for errors on every screen.
3. **Compare.** Screenshot the dashboard and the pipeline and compare them with `final-dashboard.png` and `final-pipeline.png`. Check the other screens against the spec's section 4. Fix what differs and run `npm test` again.
4. **Restart check.** Make a change, stop the app, start it, and see the change is still there.
5. **`docs/STATUS.md`.** The result of the walk-through for each criterion, anything left undone, and the final "How to run".

Covers success criteria 1 to 8 and the spec's section 4.

Done when every criterion has been seen working, the console is clean, and `npm test` passes.

## 3. Risks

1. **Drag-and-drop tests can be flaky** (phase 5). dnd-kit ignores Playwright's `dragTo`. Move cards between columns in tests with the keyboard (Space, arrows, Space), and keep one test that drags with `page.mouse` in several steps. Wait for the move request to finish before checking.
2. **Won and Lost share a column** (phase 5). A drop near the join could land in the wrong box. Each box is its own drop target and lights up; Undo covers a mistake.
3. **Dates** (phases 2, 7). Late, overdue, "last 30 days" and "this month" all depend on today, and the sample data moves with it. Every rule reads the clock from `clock.py`, pytest fixes it, and end-to-end tests assert against what the page shows, not against fixed dates.
4. **Tests touching real data** (phase 1). The end-to-end run uses its own database file and its own ports, and never reuses a running server.
5. **Windows** (phase 1). npm scripts run under `cmd` there: no inline environment variables, no single-quoted arguments, and `concurrently -k` so Ctrl+C stops both servers.
6. **Instant totals disagreeing with the server** (phase 5). The board's figures come from one function over the cards on screen, covered by Vitest, and the board refetches after each save.
7. **Undo leaving a trace** (phase 5). The undo object carries every changed field and the stage-change id; a pytest moves a deal to Won and back by undo and compares the whole record with the original.
8. **Deletes going further than the dialog says** (phases 2, 3). Preview and delete share one function, so the counts shown are the records removed.
9. **A long unattended run losing the thread** (all phases). Each phase starts by re-reading its section, ends with passing tests and a commit, and leaves a line in `docs/STATUS.md`, so any phase can be picked up or rolled back.
10. **Package names or versions that have moved on** (phases 1, 3). If a package named here doesn't exist under that name, use its current equivalent and note it in `docs/STATUS.md`.

## 4. Proof

### Backend, pytest (`backend/tests/`)

| File | Proves |
|---|---|
| `test_health.py` | The API answers |
| `test_deal_rules.py` | Usual probabilities; probability on stage change; a hand-set probability kept until the next change; no editing it when closed; `closed_on` set on Won and Lost; reopening restores the earlier expected date; late check; contact cleared on organization change; stage-change rows written |
| `test_positions.py` | A new deal goes to the top; a drop at any index renumbers the column; order survives a reload |
| `test_move_undo.py` | Move returns an undo object; undo restores the whole record and removes the stage-change row |
| `test_deletes.py` | Each delete rule; the preview's counts equal the records removed; a failed delete removes nothing |
| `test_validation.py` | Required fields; value zero or more; probability 0 to 100; email shape; an activity on exactly one of contact and deal; 422 with a message per field |
| `test_followups.py` | Overdue, coming up (today counts), further ahead, done |
| `test_timeline.py` | A deal's timeline order; a contact's timeline includes their deals' entries |
| `test_pipeline.py` | Column and board figures; Won and Lost limited to 30 days, with the older counts |
| `test_dashboard.py` | The four figures; six months; the funnel, including a Lost deal counting up to the stage it left; recent six; follow-up order |
| `test_seed.py` | The sample data covers every status and stage, late deals, overdue and coming-up follow-ups, closed deals in each of six months; seeding twice gives the same data |

### Frontend, Vitest

| File | Proves |
|---|---|
| `lib/money.test.ts` | `USD 48,000`, `USD 48K`, `USD 1.2M`, zero |
| `lib/dates.test.ts` | `7 Dec 2026`; month labels |
| `lib/deals.test.ts` | Late check |
| `lib/board.test.ts` | Column and board totals and expected revenue after a card moves |
| `lib/tableState.test.ts` | Search, sort, filter and page to and from the address |
| `components/DataTable.test.tsx` | Search narrows rows; sort by money and date uses values; 25 a page; the count line; the no-match message |
| `components/DeleteDialog.test.tsx` | Shows the counts, hides zero kinds, Cancel has the focus |

### End to end, Playwright (`e2e/`)

| File | Proves |
|---|---|
| `smoke.spec.ts` | The app opens on the dashboard with sample data; every sidebar link works; no console errors |
| `tables.spec.ts` | For organizations, contacts and deals: add, search, sort, edit, delete with the counts dialog; the change is there after a reload; the status and stage filters; a form mistake shows beside its field |
| `records.spec.ts` | Each record page shows its linked records; adding a deal from an organization; a deleted record's address shows the message |
| `pipeline.spec.ts` | A move to another column changes stage and probability and shows in the Deals table; a move within a column holds after a reload; totals change at once; adding a deal in a column; Won sets the close date; dragging back reopens; Undo restores; the older-deals link |
| `activities.spec.ts` | Logging an activity on a deal and on a contact; a stage change appears in the timeline; a contact sees their deal's entries; edit and delete; marking a follow-up done |
| `dashboard.spec.ts` | The figures match the pipeline page; winning a deal raises revenue won and deals won; a new follow-up appears and ticking Done removes it; the open pipeline figure opens the pipeline |

### By hand

The walk-through in phase 8, recorded in `docs/STATUS.md`.

### Traceability

Every requirement in `docs/spec.md`, the phase that builds it, and what proves it. Test files are named without their extensions; "walk-through" is phase 8.

| ID | Phase | Proved by |
|---|---|---|
| GEN-1 | 3 | smoke |
| GEN-2 | 2 | tables (reload), walk-through (restart) |
| GEN-3 | 1 | walk-through (no outside requests) |
| GEN-4 | 3 | money |
| GEN-5 | 3 | dates |
| GEN-6 | 8 | walk-through at 1280 px |
| GEN-7 | 3 | records, walk-through |
| GEN-8 | 3 | tables, test_validation |
| DEAL-1 | 2 | test_deal_rules |
| DEAL-2 | 2 | test_deal_rules, pipeline |
| DEAL-3 | 2 | test_deal_rules, pipeline |
| DEAL-4 | 2 | test_deal_rules, pipeline |
| DEAL-5 | 2 | test_deal_rules, tables |
| DEAL-6 | 2 | test_deal_rules |
| DEAL-7 | 2 | test_deal_rules, activities |
| ACT-1 | 2 | test_followups |
| DEL-1 | 2 | test_deletes |
| DEL-2 | 2 | test_deletes |
| DEL-3 | 2 | test_deletes |
| DEL-4 | 3 | DeleteDialog, tables |
| DEL-5 | 3 | DeleteDialog |
| DEL-6 | 6 | activities |
| NAV-1 | 3 | smoke |
| NAV-2 | 3 | smoke, records |
| NAV-3 | 4 | records |
| TBL-1 | 3 | DataTable, tables |
| TBL-2 | 3 | DataTable, tables |
| TBL-3 | 3 | tables |
| TBL-4 | 3 | DataTable |
| TBL-5 | 3 | DataTable |
| TBL-6 | 3 | tableState, tables |
| CON-1 | 3 | tables |
| CON-2 | 4 | records |
| CON-3 | 6 | test_timeline, activities |
| DEALS-1 | 4 | tables |
| DEALS-2 | 4 | tables, pipeline |
| DEALS-3 | 4 | records, activities |
| ORG-1 | 4 | records |
| TIME-1 | 6 | test_timeline, activities |
| TIME-2 | 6 | activities |
| TIME-3 | 6 | activities |
| REC-1 | 4 | records |
| PIPE-1 | 5 | pipeline, walk-through |
| PIPE-2 | 5 | test_positions, pipeline |
| PIPE-3 | 5 | pipeline |
| PIPE-4 | 5 | pipeline, walk-through |
| PIPE-5 | 5 | board, test_pipeline, pipeline |
| PIPE-6 | 5 | test_pipeline, pipeline |
| PIPE-7 | 5 | pipeline |
| PIPE-8 | 5 | pipeline (keyboard moves) |
| PIPE-9 | 5 | test_move_undo, pipeline |
| PIPE-10 | 5 | walk-through |
| DASH-1 | 7 | test_dashboard, dashboard |
| DASH-2 | 7 | test_dashboard |
| DASH-3 | 7 | test_dashboard |
| DASH-4 | 7 | test_dashboard, walk-through |
| DASH-5 | 7 | test_dashboard |
| DASH-6 | 7 | test_dashboard, dashboard |
| DASH-7 | 7 | dashboard |
| DASH-8 | 7 | walk-through |
| SEED-1 | 2 | test_seed |
| SEED-2 | 2 | test_seed |
| SEED-3 | 2 | test_seed |
| SEED-4 | 2 | test_seed |

To check that nothing is missing, run this in Git Bash or any POSIX shell from the repo root. It prints the spec IDs that have no row above, and nothing when all are traced:

```
grep -oE '\*\*[A-Z]+-[0-9]+\*\*' docs/spec.md | tr -d '*' | sort -u | while read id; do grep -qF "| $id |" docs/plan.md || echo "Not traced: $id"; done
```
