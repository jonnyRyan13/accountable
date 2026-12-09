# Status

The MVP is being built from `docs/plan.md`, one phase at a time, on the `mvp` branch.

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
| `npm test` | Runs every test: pytest, Vitest, then Playwright in Chrome. It starts its own copy of the app on ports 8001 and 5174 with its own database, so it never touches your data |
| `npm run seed` | Resets the database to the sample data. It works while the app is running; refresh the browser afterwards |

## Done so far

Before the build:

- `docs/intent.md`: what the MVP is, with the open behaviours settled.
- `docs/spec.md`: the requirements and the design. Section 8 lists concerns and recommendations, all accepted for the MVP. The three additions beyond the intent (table pages, the stage filter on Deals, Undo after a pipeline move) are agreed.
- `docs/mockups/`: the chosen looks are `final-dashboard.html` (dashboard A, with a vertical funnel) and `final-pipeline.html` (pipeline C, with B's summary panel), linked to each other through the sidebar, each with a screenshot. The other mockups there are the options that weren't chosen.
- `docs/plan.md`: how to build it, in nine phases (0 to 8), with risks, the tests that prove it, and a table tracing every spec requirement to a phase and a test.

The build:

- Phase 0, documents in line: the dashboard mockup, its screenshot and the spec now show the bottom row as 50 / 25 / 25 (funnel, follow-ups, recent activity) with six recent entries; the intent now says each open stage has a column and Won and Lost share one, as two boxes, and the spec no longer calls that a departure.
- Phase 1, skeleton and the three commands: the Python project (uv, FastAPI), the React, TypeScript and Vite frontend with the brand fonts and tokens bundled, the root npm scripts, and one passing test of each kind (pytest, Vitest, Playwright).
- Phase 2, database, sample data and the rules: the five tables, the deal rules (stage, probability, close dates, reopening, late, positions, move and undo), the delete rules with a preview that shares its code with the delete, the follow-up rule, the API for organizations, contacts, deals and activities with a message per field on a mistake, and the sample data. A new database fills itself on startup and `npm run seed` resets it. 93 pytest tests.
- Phase 3, shell, Organizations and Contacts: the sidebar and routes, the shared table (search, sort, 25 a page, the count line, state kept in the address), add and edit forms in a dialog with mistakes beside the field, the delete dialog with its counts, loading, empty, unreachable and deleted-record states, money and date formats, and the two tables with the status filter. 36 Vitest tests and 11 Playwright tests.
- Phase 4, Deals and the record pages: the Deals table with the stage filter, stage tags and the Late tag; the deal form, which picks the organization first and then one of its contacts; and a page each for an organization, a contact and a deal, with the trail, Edit, Delete and the linked records. 41 Vitest tests and 21 Playwright tests.
- Phase 5, the pipeline board: `GET /api/pipeline`, and the board itself with dragging between and within columns, separate Won and Lost boxes that light up under a card, figures that change on the drop, saving with the card put back if it fails, Undo for eight seconds, keyboard moves, Add deal per column and the older-deals links. 100 pytest tests, 53 Vitest tests and 33 Playwright tests.
- Phase 6, activities and timelines: a deal's and a contact's page return their timeline; the "Log activity" form sits at the top of each; activities can be edited and deleted from their entry; a follow-up shows its date, a Done checkbox and an "Overdue" tag. 109 pytest tests, 53 Vitest tests and 39 Playwright tests.
- Phase 7, the dashboard: `GET /api/dashboard` returns every figure; the page shows the four figures, the revenue line chart and the won-and-lost bar chart (Recharts), the hand-drawn funnel, follow-ups with a Done checkbox, and the latest six entries. 120 pytest tests, 61 Vitest tests and 46 Playwright tests.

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
