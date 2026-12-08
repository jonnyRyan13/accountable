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
| `npm run seed` | Resets the database to the sample data. Stop the app first |

## Done so far

Before the build:

- `docs/intent.md`: what the MVP is, with the open behaviours settled.
- `docs/spec.md`: the requirements and the design. Section 8 lists concerns and recommendations, all accepted for the MVP. The three additions beyond the intent (table pages, the stage filter on Deals, Undo after a pipeline move) are agreed.
- `docs/mockups/`: the chosen looks are `final-dashboard.html` (dashboard A, with a vertical funnel) and `final-pipeline.html` (pipeline C, with B's summary panel), linked to each other through the sidebar, each with a screenshot. The other mockups there are the options that weren't chosen.
- `docs/plan.md`: how to build it, in nine phases (0 to 8), with risks, the tests that prove it, and a table tracing every spec requirement to a phase and a test.

The build:

- Phase 0, documents in line: the dashboard mockup, its screenshot and the spec now show the bottom row as 50 / 25 / 25 (funnel, follow-ups, recent activity) with six recent entries; the intent now says each open stage has a column and Won and Lost share one, as two boxes, and the spec no longer calls that a departure.
- Phase 1, skeleton and the three commands: the Python project (uv, FastAPI), the React, TypeScript and Vite frontend with the brand fonts and tokens bundled, the root npm scripts, and one passing test of each kind (pytest, Vitest, Playwright).

## Changes made during the build

- Phase 1: the plan's `e2e/global-setup.ts` isn't used. Playwright starts its web servers before it runs global setup, so the database file would be deleted while the backend had it open. The end-to-end backend's start command runs the seed first instead, which replaces the e2e database before the server opens it.
- Phase 1: `httpx2` is the dev dependency for FastAPI's test client, not `httpx`, which the test client now warns is deprecated.
- Phase 1: the current package versions are newer than the plan assumed (Vite 8, TypeScript 7, React Router 7, TanStack Table 9, Recharts 3, Vitest 5). The names are unchanged.
