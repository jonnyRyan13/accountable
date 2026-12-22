# Status

The MVP is built: all nine phases of `docs/changes/mvp/plan.md` (0 to 8) are done and committed on the `mvp` branch, one commit a phase. Nothing has been pushed.

The documents are laid out for further changes: `docs/spec.md` describes the whole product as it stands and is the first thing to read, and each change has a folder, `docs/changes/<branch name>/`, with its own `intent.md` and `plan.md`. The MVP's are in `docs/changes/mvp/`.

The spec is split by product area (22 December 2026): `docs/spec.md` is now a short summary with an index, and the detail is in one file per area in `docs/specs/`. Nothing it says changed and every requirement ID is the same.

**The multi-user change is built and has run on Supabase, and not yet on Render (22 December 2026).** On the `multi-user` branch the app has sign-in, who did what, search across all records, a user menu with the theme, and everything needed to deploy: `docs/changes/multi-user/intent.md` says what it is for and `plan.md` how it was built. The spec and the code agree again. All of it has been proved on the local SQLite file with the stand-in sign-in. On 22 December 2026 it also ran on Supabase: the first start made the tables with row level security on all seven, the sample data loaded, and Jon signed in with a real account in both `npm run dev` and the built app (`npm run start`) and added an organization, a contact and a deal. One thing waits for Jon: the service on Render. What is left is listed under "Multi-user: not done yet" below. The area files the change added are `docs/specs/sign-in.md` and `docs/specs/search.md`, and the chosen mockup is `docs/changes/multi-user/mockups/final.html`.

Where an older note below says "section 4" or "section 8" of the spec, that is now `docs/specs/look-and-feel.md` or `docs/specs/known-limits.md`.

## How to run

You need Node.js 26 (with npm) and [uv](https://docs.astral.sh/uv/). uv fetches Python 3.12 by itself. The tests also need Google Chrome installed.

Once, from the repo root:

```
npm install
uv sync
```

Then copy `.env.example` to `.env`. The copy works as it is: it switches on the stand-in sign-in, so the app runs on the local SQLite file, `backend/data/accountable.db`, and the sign-in screen shows two buttons, "Sign in as Dana Okafor" and "Sign in as Sam Rivera", with no password. With no `.env`, the app refuses to start and says why.

To use the team's data and the real sign-in instead, take the stand-in line out of `.env` and fill in the three Supabase settings, as the file's own comments say. Use one way or the other: the app refuses to start with both.

Then:

| Command | Does |
|---|---|
| `npm run dev` | Starts the backend and the frontend together. Open http://localhost:5173. Ctrl+C stops both |
| `npm run start` | Builds the frontend, then runs the built app as Render does: one server for the frontend and the API. Open http://localhost:8000 |
| `npm run check` | Runs every check: formatting, the linters, the type checkers, then every test. `npm run check:quick` leaves out the Playwright tests, and `npm run format` fixes the formatting |
| `npm test` | Runs only the tests: pytest, Vitest, then Playwright in Chrome. It starts its own copy of the app on ports 8001 and 5174 with its own database and the stand-in sign-in. It never reads `.env`, so it never touches your data or Supabase |
| `npm run seed` | Resets the database to the sample data. It works while the app is running; refresh the browser afterwards. When `.env` points at Supabase it refuses, unless it is run as `npm run seed -- --replace-team-data`, which replaces the team's data |

`npm run dev`, `npm run start` and `npm run seed` follow `.env`. Check which database it names before running `npm run seed`.

## How to deploy

The team's copy runs on Render's free plan as one web service, described by `render.yaml`. Steps 1 to 4 were done on 22 December 2026; steps 5 and 6 have not been done yet.

1. In Supabase, switch off "Allow new users to sign up", and add each person with an email and a password.
2. With `.env` holding the three Supabase settings, run `npm run dev` once. The app makes the tables as it starts. It never loads the sample data there by itself.
3. For sample data, run `npm run seed -- --replace-team-data`. It replaces every record in the team's database.
4. Run `npm run start` and sign in, to see the built app working against Supabase on this computer.
5. In Render, make a new Blueprint from the repo. Render reads `render.yaml` and asks for `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. `DATABASE_URL` is the session pooler's address, on port 5432. Never set `ACCOUNTABLE_STAND_IN` there.
6. Merge to `main`. Render builds and deploys on every push to `main`, and checks the app at `/api/health`.

In the first build's log, check that Node is version 26 and that the app starts. Known limit 41 in `docs/specs/known-limits.md` has the fallback for each. On the free plan the app sleeps after 15 minutes with no visits, and the next visit waits about a minute.

## Done so far

Before the build:

- `docs/changes/mvp/intent.md`: what the MVP is, with the open behaviours settled.
- `docs/spec.md`: the requirements and the design. Section 8 lists concerns and recommendations, all accepted for the MVP. The three additions to what the intent asked for (table pages, the stage filter on Deals, Undo after a pipeline move) are agreed.
- `docs/mockups/`: the chosen looks are `final-dashboard.html` (dashboard A, with a vertical funnel) and `final-pipeline.html` (pipeline C, with B's summary panel), linked to each other through the sidebar, each with a screenshot. The other mockups there are the options that weren't chosen.
- `docs/changes/mvp/plan.md`: how to build it, in nine phases (0 to 8), with risks, the tests that prove it, and a table tracing every spec requirement to a phase and a test.

The build:

- Phase 0, documents in line: the dashboard mockup, its screenshot and the spec now show the bottom row as 50 / 25 / 25 (funnel, follow-ups, recent activity) with six recent entries; the intent now says each open stage has a column and Won and Lost share one, as two boxes, and the spec no longer calls that a departure.
- Phase 1, skeleton and the three commands: the Python project (uv, FastAPI), the React, TypeScript and Vite frontend with the brand fonts and tokens bundled, the root npm scripts, and one passing test of each kind (pytest, Vitest, Playwright).
- Phase 2, database, sample data and the rules: the five tables, the deal rules (stage, probability, close dates, reopening, late, positions, move and undo), the delete rules with a preview that shares its code with the delete, the follow-up rule, the API for organizations, contacts, deals and activities with a message per field on a mistake, and the sample data. A new database fills itself on startup and `npm run seed` resets it. 93 pytest tests.
- Phase 3, shell, Organizations and Contacts: the sidebar and routes, the shared table (search, sort, 25 a page, the count line, state kept in the address), add and edit forms in a dialog with mistakes beside the field, the delete dialog with its counts, loading, empty, unreachable and deleted-record states, money and date formats, and the two tables with the status filter. 36 Vitest tests and 11 Playwright tests.
- Phase 4, Deals and the record pages: the Deals table with the stage filter, stage tags and the Late tag; the deal form, which picks the organization first and then one of its contacts; and a page each for an organization, a contact and a deal, with the trail, Edit, Delete and the linked records. 41 Vitest tests and 21 Playwright tests.
- Phase 5, the pipeline board: `GET /api/pipeline`, and the board itself with dragging between and within columns, separate Won and Lost boxes that light up under a card, figures that change on the drop, saving with the card put back if it fails, Undo for eight seconds, keyboard moves, Add deal per column and the older-deals links. 100 pytest tests, 53 Vitest tests and 33 Playwright tests.
- Phase 6, activities and timelines: a deal's and a contact's page return their timeline; the "Log activity" form sits at the top of each; activities can be edited and deleted from their entry; a follow-up shows its date, a Done checkbox and an "Overdue" tag. 109 pytest tests, 53 Vitest tests and 39 Playwright tests.
- Phase 7, the dashboard: `GET /api/dashboard` returns every figure; the page shows the four figures, the revenue line chart and the won-and-lost bar chart (Recharts), the hand-drawn funnel, follow-ups with a Done checkbox, and the latest six entries. 120 pytest tests, 61 Vitest tests and 46 Playwright tests.
- Phase 8, polish and the walk-through: the finish checks and the walk-through below. `npm test` passes: 120 pytest tests, 61 Vitest tests and 46 Playwright tests.
- After the build, the review: the seven findings below, fixed. `npm test` passes: 137 pytest tests, 64 Vitest tests and 47 Playwright tests.
- After the review, the documents reorganized (11 December 2026): the MVP's intent and plan moved to `docs/changes/mvp/`, unchanged. `docs/spec.md` rewritten to stand alone: it opens with the problem and the product, no longer defers to an intent, and now states eight behaviours the build and the review added (listed under "Changes made during the build"). Its requirement IDs are unchanged. `AGENTS.md` and `docs/REVIEW.md` updated to match. No code changed, so the tests weren't re-run.
- The checks (11 December 2026, on the `harness` branch): Ruff, mypy in strict mode and Prettier added, `strict` set in the tsconfig files, and oxlint made to fail on a warning. New commands: `npm run check`, `npm run check:quick` and `npm run format`, plus `format:check`, `lint` and `typecheck` for one step at a time. The whole repo was formatted, and what the checks found was fixed without switching off any rule or adding an ignore comment: type hints across the backend and its tests, sorted imports, two `zip` calls, the 12 oxlint warnings. `npm run check` passes: 137 pytest tests, 64 Vitest tests and 47 Playwright tests. No behaviour changed. What was noticed and left is in `docs/changes/harness/backlog.md`.
- The hooks (11 December 2026, on the `harness` branch): three added. A pre-commit hook, run by lefthook from `lefthook.yml`, formats the staged files and then runs the linters, the type checkers and gitleaks, with no tests; `npm install` puts it in place, and gitleaks is installed separately (`winget install Gitleaks.Gitleaks` on Windows). A Claude Code stop hook, `.claude/hooks/stop-check.mjs`, runs `npm run check:quick` when the agent finishes a turn and hands a failure back to it, once a turn. A second Claude Code hook, `.claude/hooks/block-env.mjs`, blocks the agent's edits to `.env` files, with a deny rule in `.claude/settings.json` behind it. Each was tested by its builder with throwaway files and made-up hook input: the pre-commit hook against badly formatted files, lint and type errors and a fake secret, and the two agent scripts by piping hook input into them. No app code changed. `docs/standards/tooling.md` describes the hooks, and what they don't cover is in `docs/changes/harness/backlog.md`.
- CI (11 December 2026, on the `harness` branch): `.github/workflows/ci.yml` has one job, `check`, that runs on every push to any branch. It scans the whole history with gitleaks first, then installs Node and uv and runs the checks. It uses no secrets. It has not run on GitHub yet.
- Dark mode (14 December 2026, on the `dark-mode` branch): all five phases of `docs/changes/dark-mode/plan.md`. Every color in the frontend is now a token in `frontend/src/styles/tokens.css`, once for light mode and once for dark, and a test fails if a color is written anywhere else. A "Dark mode" / "Light mode" button at the foot of the sidebar switches the whole app; the choice is kept in the browser's local storage (key `accountable-mode`) and a short script in `frontend/index.html` applies it before the app loads. Dark mode is green: page `#061F17`, panels `#0C2E22`, dialogs and inputs `#143D2E`, sidebar `#03140E`. Light mode was compared with screenshots taken before the work, pixel for pixel, on ten screens: the only differences are the new button and a clock field that shows the time of day. Both modes were looked at on every screen, with forms, dialogs, messages, chart tooltips, a drag, an empty table and a failed load. The screenshots are in `docs/changes/dark-mode/`. No backend file and no `package.json` changed. `npm run check:quick` passes: 137 pytest tests and 94 Vitest tests. Playwright has 56 tests: all passed on one full run, and on another an existing test (`records.spec.ts`, "a deleted record reached with the Back button") failed once and then passed three times on its own; see `docs/changes/dark-mode/backlog.md`. The branch was reviewed against `docs/REVIEW.md` on 14 December 2026, by the agent that built it. Two findings must be fixed before the merge and were still open on 15 December: the commits are not Conventional Commits and the build is one commit with several purposes, and placeholder text in dark mode is about 4.0:1, under THEME-4. The smaller findings are in the backlog.
- CI without the end-to-end tests (15 December 2026, on the `subagents` branch): the workflow now runs `npm run check:quick` in place of `npm run check`, so CI runs the format check, the linters, the type checkers, pytest and Vitest, and no longer runs Playwright. The step that uploaded the Playwright report is gone, and `playwright.config.ts` no longer writes an HTML report when `CI` is set, since nothing read it. The end-to-end tests now run only where someone runs `npm run check`. `docs/STANDARDS.md` still says "CI runs everything"; it was left for the user to change.
- Hooks for the subagents (15 December 2026, on the `subagents` branch): `reviewer` has a read-only hook on Bash (`.claude/hooks/reviewer-read-only.mjs`) and `ui-check` has a hook that keeps saved files in `.playwright-mcp/` (`.claude/hooks/ui-check-screenshots.mjs`). Each is wired up in its agent file and described in `docs/standards/tooling.md`. Both were tested by feeding the scripts allowed and refused inputs, and then through the real subagents in a new Claude Code session, where each blocked what it should and let the rest through. A session that was open before the hooks were added does not pick them up.
- Subagents (15 December 2026, on the `subagents` branch): two project subagents added in `.claude/agents/`, both on Sonnet. `reviewer` reviews a branch against `docs/REVIEW.md` and reports by severity; it has the read tools and Bash, and is told to run only commands that read. `ui-check` opens each page of the running app with the Playwright MCP server in both modes, saves screenshots in `.playwright-mcp/`, and checks them against the brand skill and `docs/spec.md`; it has no tool that edits files or runs commands. Both were run once on 15 December: `reviewer` on commit `0f4beeb`, and `ui-check` on the dashboard and the pipeline in both modes. Neither changed a file other than the screenshots.
- Multi-user, phase 1 (22 December 2026, on the `multi-user` branch): sign-in and who did what are built, parts 1A to 1G of `docs/changes/multi-user/plan.md`. The app runs on SQLite with the stand-in sign-in (`ACCOUNTABLE_STAND_IN=1`), and the end-to-end tests sign in with it: every test starts signed in as Dana, and `e2e/sign-in.spec.ts` and `e2e/who.spec.ts` prove sign-in and who did what in a real browser. The first run on Supabase (plan steps 1F.4 and 1F.5) was done later the same day: tables made, sample data loaded, a real sign-in, an `ES256` signing key, row level security on every table and sign-ups off. Phases 2 to 4 are not finished.
- Multi-user, phase 2 (22 December 2026, on the `multi-user` branch): search is built, parts 2A and 2B of `docs/changes/multi-user/plan.md`. `GET /api/search?q=` finds organizations, contacts and deals by part of a name, and a top bar on every screen holds the search box, with its list grouped by kind and worked by mouse or keyboard; `e2e/search.spec.ts` proves it in a real browser. The right end of the bar is empty and the sidebar's "Dark mode" button stays until the menu, in phase 3.
- Multi-user, phase 3 (22 December 2026, on the `multi-user` branch): the user menu is built, parts 3A and 3B of `docs/changes/multi-user/plan.md`. A Sea Green circle with the person's initials sits at the right end of the top bar; its menu shows who is signed in, the theme (Light, Dark or System) and "Sign out". A new browser starts on System, which follows the device, and a choice made with the old sidebar button is kept; that button is gone. `e2e/menu.spec.ts` proves it in a real browser, and `e2e/mode.spec.ts` now chooses the theme through the menu.
- Multi-user, phase 4 (22 December 2026, on the `multi-user` branch): deploying and the record, parts 4A and 4B of `docs/changes/multi-user/plan.md`. The backend serves the built frontend when `frontend/dist` is there, so the whole app is one web service; `npm run start` builds and runs it that way, and `render.yaml` describes the service for Render's free plan with no value for any Supabase setting. The spec was read against the code and corrected where the build ended up different, with known limits 33 to 41 added; `docs/TECH_STACK.md` now says where the data, the sign-in and the team's copy live; the `reviewer` agent reads the area files in `docs/specs/`; and what was noticed and left is in `docs/changes/multi-user/backlog.md`. After the final review's fixes, `npm run check` passes: 291 pytest tests, 217 Vitest tests and 86 Playwright tests. One Playwright test (`e2e/menu.spec.ts`, "the menu opens, moves and closes with the keyboard") failed once before that; the cause was the test's timing and it is fixed in the test; see the backlog.
- Multi-user, the whole change (22 December 2026): what was built across the four phases. Everyone signs in, with Supabase Auth or, on the local SQLite file, the stand-in's two people. Every route but the health check and `GET /api/sign-in` refuses a request with no valid sign-in. Each organization, contact, deal and activity records who added it and who last changed it, and each stage change who made it; record pages and timelines show the names. A top bar on every screen holds a search box that finds organizations, contacts and deals by part of a name, and a menu under the person's initials with the theme (Light, Dark or System) and "Sign out". The data can live in Postgres on Supabase, with the tables made by migrations and locked to the browser's key, or in the local SQLite file. Five libraries were added: psycopg, Alembic, PyJWT with cryptography, `@supabase/supabase-js` and `@radix-ui/react-dropdown-menu`. The `reviewer` agent ran on all four phases and `ui-check` ran twice, and what they found was fixed.

## The walk-through

Done on 9 December 2026 in Chrome, driven through the Playwright MCP server the way a salesperson would use it: the data reset with `npm run seed`, the app started with `npm run dev`, every section and every action by clicking, typing and dragging. The browser's console was watched on every screen and stayed empty, with no errors and no warnings, and the app made no request to any address but its own.

| Criterion | Result |
|---|---|
| 1. One command, lands on the dashboard, sample data everywhere | Seen. `npm run dev` started both halves; the dashboard opened with USD 118,000 won this month; Organizations showed 21, Contacts 64, Deals 51, and the pipeline 25 cards |
| 2. Add, search, sort, edit and delete; changes last; deleting says what goes; reset | Seen. An organization was added, found by search, renamed and still there after a refresh; sorting by open value put the largest first. Deleting it said "This also deletes 1 contact, 2 deals and 2 activities", with Cancel focused, and exactly those went (22 to 21 organizations, 65 to 64 contacts, 53 to 51 deals). A deal added before stopping the app was there after starting it again. `npm run seed` then brought back the sample data while the app was running. Contacts and deals were added, edited and deleted the same way |
| 3. Status filter and linked records | Seen. Lead, Qualified and Customer each showed only their own contacts, with the count (23, 14 and 28 of 65). The organization's page listed the contact and the deal added from it; the deal's page linked to both; the contact's page listed the deal |
| 4. The pipeline | Seen. A USD 24,000 card dragged from New to Proposal changed to 50%, and at the drop New fell by USD 24,000, Proposal rose by it, and expected revenue rose by USD 9,600; the Deals table showed Proposal and 50%. Dropped at the bottom of its own column it stayed there after a refresh. A deal added in Negotiation started there at 75%. Four late deals carried the Late tag and a Raspberry date. Dropped in Won the deal read "Closed 9 Dec 2026"; it went on to Lost, and back to Qualified at 25% with its earlier date; Undo put a move back. Won and Lost showed their last 30 days with "18 older deals" and "8 older deals" |
| 5. Activities, follow-ups and timelines | Seen. A call and an older activity logged on a deal appeared in its timeline, newest first, with the stage change between them; the contact's timeline showed all three with links to the deal, plus a note logged on the contact. An activity was edited and deleted (the dialog gives no counts). On the dashboard the follow-ups went from "5 overdue, 6 coming up" to "6 overdue, 7 coming up", and ticking the overdue one Done took it back to 5 |
| 6. The dashboard matches the data | Seen. Its open value and expected revenue were the pipeline page's to the dollar. Marking the USD 24,000 deal won took revenue won from USD 118,000 to USD 142,000, deals won from 4 to 5, and the open pipeline down by USD 24,000. Both charts cover July to December |
| 7. Sharp, modern, on brand | Checked by eye. The dashboard at 1440 px and the pipeline at 1600 px were compared with `final-dashboard.png` and `final-pipeline.png` and match in layout, color and type; the other screens were checked against the spec's section 4. This one is a judgement, so have a look yourself |
| 8. Used end to end in a real browser, clean console | This walk-through |

Finish checks: every control shows a 2 px focus ring (white in the sidebar, Cerulean elsewhere); movement is 150 ms and stops under reduced motion; at 1280 px no page scrolls sideways and no heading, figure, button or tag is cut off, and the board scrolls sideways inside its own area.

## Multi-user: the walk-through

Done on 22 December 2026 in Chrome, at 1280 px wide, with a script that clicks, types and drags the way a person would, once in light mode and once in dark. The app ran on a new SQLite file in a temporary folder with the stand-in sign-in; it was not started with `npm run dev`, and nothing touched Supabase. The screenshots were looked at one by one against `docs/specs/look-and-feel.md` and the brand skill.

| What | Result |
|---|---|
| Sign in | Seen. Opening `/deals` signed out showed only the sign-in screen, in two halves, with the two stand-in buttons and the help line. Signing in as Dana Okafor landed on `/deals` |
| Every screen | Seen in both modes: Dashboard, Organizations, Contacts, Deals, Pipeline, a page for each kind of record, the not-found page and "This record was deleted". No page scrolled sideways |
| Add, edit and delete | Seen for an organization, a contact, a deal and an activity. A form saved empty said what was wrong beside the field. Each page read "Added by Dana Okafor on 22 Dec 2026", then ", last changed by Dana Okafor on 22 Dec 2026" after its first edit |
| Activities | Seen. A call logged on a deal showed in its timeline with "Dana Okafor" beside the time; it was edited, its follow-up ticked Done, and deleted |
| Move and undo | Seen. A card dragged from New to Qualified showed "moved to Qualified" with Undo; Undo put it back. Moved again, the deal's timeline read "Moved from New to Qualified by Dana Okafor" |
| Search | Seen. "walk" listed one organization, one contact and one deal under their headings, with the match picked out. A search with no match read "No matches." A click opened the record and cleared the box, and the arrow keys with Enter opened one too |
| The three themes | Seen. System followed the device both ways, Dark and Light held against it, the tick moved, and the choice was still there after a reload. The menu opened, moved and closed with the keyboard |
| Sign out, sign in as Sam | Seen. "Sign out" showed the sign-in screen and Back did not bring the app back. As Sam Rivera the button read SR and the menu "Signed in as Sam Rivera". A sample record Sam edited read "Sample data, last changed by Sam Rivera on 22 Dec 2026" |
| Console and requests | Clean. No error, no warning and no failed request in either mode, and no request to any address but the app's own. The one line in the console was the browser's own note for the 404 that opening a deleted record is meant to get |

Two things seen once earlier in the build were watched for and not seen: the Dashboard and the first load of the Pipeline disagreeing (both read USD 434,250 expected revenue, in both modes), and an "Invalid hook call" from the menu.

The intent's six success criteria, against the table in the plan's Proof:

| | Criterion | Result |
|---|---|---|
| 1 | `npm run check` passes and never touches Supabase | Passes. The tests never read `.env`, and `test_config.py` proves `ACCOUNTABLE_DB` wins over `DATABASE_URL`. The run was made with `.env` as it is on this computer; it was not repeated with a different `.env`, because agents don't edit that file |
| 2 | Signed out, nothing shows and every route refuses | `test_auth.py` and `e2e/sign-in.spec.ts` pass; seen in the walk-through |
| 3 | Every record and activity shows who added it | `test_who.py` and `e2e/who.spec.ts` pass; seen in the walk-through |
| 4 | Search finds each kind by part of a name, in any case | `test_search.py` and `e2e/search.spec.ts` pass; seen in the walk-through |
| 5 | The theme is remembered, System follows the device, a new browser starts on System | `theme.test.ts` and `e2e/menu.spec.ts` pass; seen in the walk-through |
| 6 | The built app runs here as on Render, against Supabase | **Not done.** It waits for Jon's word |

## Multi-user: not done yet

Done on 22 December 2026: the first run on Supabase, the three checks there (an `ES256` signing key, row level security on all seven tables, sign-ups off) and the built app signed in against Supabase, which is success criterion 6. What is left:

- **Render.** Making the service from `render.yaml`, entering the three settings and merging to `main`. Two things are unproved until the first deploy: that Render honours the Node version pinned in `package.json`, and that `uv` is found when the app starts (known limit 41). This waits for Jon.
- **A name for each person.** Supabase's dashboard has no box for one, so on the real sign-in everyone shows by their email until a way is chosen (known limit 31).
- **An activity added on Supabase.** An organization, a contact and a deal were added with a real sign-in; an activity was not tried.

## Review findings

The `mvp` branch was reviewed against `docs/REVIEW.md` on 9 December 2026 (bugs, security, and match with the spec and plan; the CSS was left out). It found two Important issues and five nits. All seven are fixed, each with a test, and `npm test` passes: 137 pytest tests, 64 Vitest tests and 47 Playwright tests.

| # | Kind | Issue | Where | Fix |
|---|---|---|---|---|
| 1 | Important | A deleted record's page comes back when it is reached with the Back button, instead of "This record was deleted" (GEN-7). The page's cached copy is kept when the refetch answers 404, and the pages only checked for data | `frontend/src/pages/DealPage.tsx`, `ContactPage.tsx`, `OrganizationPage.tsx` | Fixed. The three record pages show "This record was deleted" whenever the latest answer is a 404, whatever copy is held. `e2e/records.spec.ts` deletes a record and goes Back |
| 2 | Important | `POST /api/deals/{id}/undo-move` saved whatever it was sent: any stage, probability or dates, and it deleted any stage change of the deal it was given (DEAL-7). A stage that doesn't exist made the pipeline and the dashboard fail until the deal was edited. Only a hand-made request could do it | `backend/app/schemas.py`, `backend/app/rules/deals.py` | Fixed. The route checks the stage, probability and dates as the other deal routes do, and only undoes the deal's latest move: the stage change it removes must be the deal's newest and match the stages involved. Anything else is refused with "This move can no longer be undone." |
| 3 | Nit | A website typed without `https://`, such as `acme.com`, became a link to a page inside the app | `backend/app/schemas.py`, the organization pages | Fixed. The backend saves a website with `https://` in front when none was typed, and refuses anything that isn't a web address. The link also adds it for a website saved earlier |
| 4 | Nit | Giving a done follow-up a new date left it done, so it never showed on the dashboard | `backend/app/routers/activities.py` | Fixed. A new follow-up date makes the follow-up not done, unless the same edit says it is done |
| 5 | Nit | Every server error was shown as "Accountable can't reach its backend" | `frontend/src/api/client.ts` | Fixed. The backend answers its own faults in JSON, and the app shows "Something went wrong in Accountable. Try again." for them. The "can't reach" message is kept for a backend that isn't running |
| 6 | Nit | Won and Lost on the pipeline showed 31 days, not 30, because the cutoff day was counted | `backend/app/rules/pipeline.py` | Fixed. The boxes show today and the 29 days before it |
| 7 | Nit | The charts' sentence for screen readers gave the whole range the last month's year ("from August to January 2027") | `frontend/src/lib/dashboard.ts` | Fixed. Both charts' sentences name both years when the six months cross a new year ("from August 2026 to January 2027") |

## Left undone and worth knowing

- The date and time boxes in forms are the browser's own, so while typing they show dates in the computer's format (such as 12/09/2026). Everywhere else dates read 9 Dec 2026.
- An address that doesn't exist shows a bare "Page not found" heading.
- The walk-through was in Chrome only, at 1280, 1440 and 1600 px wide.
- The backend's restart-on-edit in `npm run dev` (for someone changing the code) wasn't tried in this session; starting, stopping and starting again were.
- The limits in `docs/specs/known-limits.md` stand. Since the multi-user change the app has sign-in and is shared by a team; it is still US dollars only.

## Changes made during the build

- Phase 1: the plan's `e2e/global-setup.ts` isn't used. Playwright starts its web servers before it runs global setup, so the database file would be deleted while the backend had it open. The end-to-end backend's start command runs the seed first instead, which replaces the e2e database before the server opens it.
- Phase 1: `httpx2` is the dev dependency for FastAPI's test client, not `httpx`, which the test client now warns is deprecated.
- Phase 1: the current package versions are newer than the plan assumed (Vite 8, TypeScript 7, React Router 7, TanStack Table 9, Recharts 3, Vitest 5). The names are unchanged.
- Phase 2: the move and undo routes (`POST /api/deals/{id}/move` and `/undo-move`) were built here, not in phase 5, because the position rules can't be tested without a move. The spec's API table now lists `undo-move`.
- Phase 2: `npm run seed` empties and refills the tables in place instead of deleting the file, so it also works while the app is running.
- Phase 2: the backend reloader in `npm run dev` watches only `backend/` (`--reload-dir backend`), not the whole repo with `node_modules`.
- Phase 2: a deal added straight into Won or Lost has no stage before it closed, so the funnel counts a Lost one as having reached New only. The spec didn't say; DASH-4 now does.
- Phase 3: the end-to-end tests' Vite server runs with `--bypass-lock` and its own cache folder. Vite 8 refuses a second dev server for one project, which would make `npm test` fail while `npm run dev` is running.
- Phase 3: the page's minimum width is 1264 px, not 1280, so a 1280 px window with a scrollbar doesn't scroll sideways.
- Phase 5: each open column has a drop place under its last card (around its "Add deal" button), so a card dropped below the others goes last. The spec only says a card can go to any place in a column; this is how the bottom place is reached.
- Phase 5: the board's figures stay as they were while a card is being dragged and change when it is dropped, as PIPE-5 says, rather than changing as it passes over each column.
- Phase 5: a screen reader hears the deal's and the stage's names during a keyboard move ("Northwind pilot is over Proposal"), in place of the drag library's numbered wording.
- Phase 6: when "When" on the log-activity form is left as it opened, the activity is logged at the moment it is saved, not the moment the page was opened.
- Phase 7: the spec doesn't say how the "this month" figures word their change. Revenue shows a percentage ("Down 42% from November"), deals won a count ("Down 3 from November"), equal months "Same as November", and a month after nothing was won "Up from nothing in November", since there is no percentage to give.
- Phase 7: the follow-ups panel scrolls once it is taller than 560 px. The spec says only that it scrolls if the list is long.
- Phase 7: a dropped card settles in 150 ms (the drag library's own 250 ms was the one movement in the app at a different speed), and at once under reduced motion.
- Review: a website is saved with `https://` in front if it was typed without, and one that isn't a web address is refused. The spec's Organization table now says so.
- Review: "the last 30 days" on the pipeline's Won and Lost boxes means today and the 29 days before it. It was 31 days. PIPE-6 now says so.
- Review: an undo is only accepted for the deal's latest move. An older one is refused, and the app says the move couldn't be undone.
- Dark mode: two tokens the plan didn't list. `--border` takes over from `--mist` for the outlines of inputs and secondary buttons, because Sea Mist is too bright for an outline on dark green; its light value is Sea Mist, so light mode is unchanged. `--chart-cursor-edge` is the outline of the bar a chart tooltip points at: it was the chart library's own grey (`#CCC`), which glared in dark mode. Its light value is that same grey.
- Dark mode: the Message color in dark mode is `#1D5441`, not the plan's `#143D2E`, which was the same as Raised and hid the Undo button on a message. The spec's table now says so.
- Dark mode: `frontend/index.html` also has a three-line style that sets the browser's own dark page (`color-scheme`) for dark mode. In `npm run dev` the app's styles arrive with its script, so without it a dark-mode page was white for a moment. It names no color.
- Dark mode: the end-to-end test for "dark from the first paint" holds the app's script back and checks the page is already marked dark and using the browser's dark page. It can't check the green background at that moment, because in `npm run dev` the tokens arrive with the script.
- Dark mode: `tokens.test.ts` reads the style files from the disk, because Vitest hands CSS files to a test empty. It asks for Node's types in its first lines; no config file changed.
- Multi-user: four existing backend test files needed an edit, where the plan expected only `conftest.py` to change. `test_seed.py` and `test_validation.py` each build their own client, which now signs in; `test_deletes.py` expects the list of people to be left alone; and `test_move_undo.py` compares everything but `updated_at`, because an undo counts as a change.
- Multi-user: tests were added outside the plan's lists, in `frontend/src/auth/SignIn.test.tsx`, `frontend/src/lib/theme.test.ts`, `e2e/records.spec.ts` and `e2e/pipeline.spec.ts`.
- Multi-user: the app refuses to start in two more cases than the plan named: with some but not all of the three Supabase settings, and with a `DATABASE_URL` that is not a Postgres address. The connection to Supabase asks for `sslmode=require` unless the address sets it. AUTH-10 and `docs/specs/technical.md` now say so.
- Multi-user: a token with no email is refused, the two clocks may differ by 30 seconds, and a refused request gets one fresh token and one more try before the sign-in screen shows. AUTH-5 and AUTH-8 now say so.
- Multi-user: a third sign-in message, "Accountable couldn't sign you in. Try again in a moment.", for a refusal that is neither a wrong password nor a service that can't be reached. The stand-in's sign-in screen has a help line.
- Multi-user: the search matches and sorts in Python, not in the database, so SQLite and Postgres give the same list. An accent has to be typed to match. SEARCH-2, SEARCH-3 and SEARCH-7 say how.
- Multi-user: the names of who added and last changed a record are sent on every answer that holds one record, not only when a page is opened. The lists carry the ids alone.
- Multi-user: sample data that someone later edits reads "Sample data, last changed by" and the name. WHO-4 now says so.
- Multi-user: Accountable's list of people is kept up to date on any request whose token carries a changed name or email, not only at sign-in. WHO-5 now says so.
- Multi-user: the menu button's name for a screen reader is "Menu"; choosing a theme closes the menu; the menu has a loading line and an error line for the person's details; and a row reached with the keyboard has a focus ring. MENU-1 and MENU-2 now say so.
- Multi-user: the theme holds for the visit when the browser blocks local storage. THEME-2 says so.
- Multi-user: in the built app a missing file under `/assets/` answers 404, the page is sent with `Cache-Control: no-cache`, and an unknown address under `/api` answers 404 in JSON. `docs/specs/technical.md` has a section for the built app.
- Multi-user: the server's access log is off in `npm run dev`, in `npm run start` and on Render, so what is typed into the search box is not logged.
- Multi-user: the page starts 20 px from the top of the window, not 32 px, to match the mockup's top bar. Long names and emails now wrap in the short tables on record pages, which ends a sideways scroll at 1280 px that was there before this change (REC-3).
- Multi-user: errors are the backend's own classes in `backend/app/errors.py`, where `docs/standards/python.md` asks for `HTTPException`. The standard was left as it is, for Jon to decide; see `docs/changes/multi-user/backlog.md`.
- Multi-user: the intent said a person shows by the name "typed into their details in Supabase". Supabase's dashboard has no such box, so the name comes from the sign-in token when it is there, and the email shows otherwise. The intent has that one correction, and its two "Still to find out" items are answered.
