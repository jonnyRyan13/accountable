# Status

The MVP is built: all nine phases of `docs/changes/mvp/plan.md` (0 to 8) are done and committed on the `mvp` branch, one commit a phase. Nothing has been pushed.

The documents are laid out for further changes: `docs/spec.md` describes the whole product as it stands and is the first thing to read, and each change has a folder, `docs/changes/<branch name>/`, with its own `intent.md` and `plan.md`. The MVP's are in `docs/changes/mvp/`.

The spec is split by product area (22 December 2026): `docs/spec.md` is now a short summary with an index, and the detail is in one file per area in `docs/specs/`. Nothing it says changed and every requirement ID is the same.

**The spec is ahead of the code (22 December 2026).** `docs/spec.md` and the area files now describe the product with the multi-user change (`docs/changes/multi-user/intent.md`): sign-in, who did what, search, the menu, Supabase and Render. None of that is built yet. The new area files are `docs/specs/sign-in.md` and `docs/specs/search.md`. The mockup is chosen: `docs/changes/multi-user/mockups/final.html` (option A's bar, search list and menu, with option B's sign-in screen, from `top-bar-options.html`). Still to come for this change: the plan and the build. Still open: how a person gets a name (known limit 31); the mockup shows people by email.

Where an older note below says "section 4" or "section 8" of the spec, that is now `docs/specs/look-and-feel.md` or `docs/specs/known-limits.md`.

## How to run

You need Node.js 24 or later (with npm) and [uv](https://docs.astral.sh/uv/). uv fetches Python 3.12 by itself. The tests also need Google Chrome installed.

Once, from the repo root:

```
npm install
uv sync
```

Then:

| Command | Does |
|---|---|
| `npm run dev` | Starts the backend and the frontend together. Open http://localhost:5173. Ctrl+C stops both |
| `npm run check` | Runs every check: formatting, the linters, the type checkers, then every test. `npm run check:quick` leaves out the Playwright tests, and `npm run format` fixes the formatting |
| `npm test` | Runs only the tests: pytest, Vitest, then Playwright in Chrome. It starts its own copy of the app on ports 8001 and 5174 with its own database, so it never touches your data |
| `npm run seed` | Resets the database to the sample data. It works while the app is running; refresh the browser afterwards |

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
- The limits the spec's section 8 already lists stand: one user, no sign-in, US dollars only.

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
