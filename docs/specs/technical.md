# Spec: technical design

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

### Shape

- `frontend/`: React, TypeScript and Vite. One page per screen, routed in the browser.
- `backend/`: FastAPI. Serves a JSON API under `/api`. In development Vite passes `/api` requests on to it.
- One SQLite file, `backend/data/accountable.db`, ignored by git. An environment variable points the tests at a database of their own.
- All rules that change data (DEAL-1 to DEAL-7, DEL-1 to DEL-3, PIPE-2) live in the backend, so the table, the form and the board can't disagree. The frontend shows the result at once and corrects itself if the server says otherwise.
- Every color is a token, defined once for light mode and once for dark mode in `frontend/src/styles/tokens.css`. Styles and charts use the tokens and never a color of their own, so switching mode changes one set of values. The mode is the one thing the frontend keeps in the browser's local storage; the backend doesn't know about it.

### Libraries

Chosen for being popular and well supported.

| Need | Library |
|---|---|
| Routing | React Router |
| Fetching and caching API data | TanStack Query |
| Tables (sort, search, pages) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Dialogs, menus, checkboxes | Radix UI primitives |
| Fonts | Fontsource packages |
| API validation | Pydantic |
| Database | SQLAlchemy Core |

### Tables in the database

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at |
| `contacts` | id, name, email, phone, job_title, organization_id (optional), status, created_at |
| `deals` | id, name, organization_id, contact_id (optional), stage, value, probability, expected_close_date, closed_on (optional), stage_before_close (optional), position, created_at |
| `activities` | id, type, contact_id or deal_id (exactly one), description, happened_at, follow_up_date (optional), done |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at |

Deleting is done in one transaction, so either everything in the dialog goes or nothing does. `position` is a number per stage; the backend renumbers a column when a card is dropped in it.

### API

| Method and path | Does |
|---|---|
| `GET /api/organizations`, `/contacts`, `/deals` | Lists, with the counts and names each table needs |
| `GET /api/<kind>/{id}` | One record with its linked records and timeline |
| `POST /api/<kind>`, `PATCH /api/<kind>/{id}` | Add, edit |
| `GET /api/<kind>/{id}/delete-preview` | The counts for the delete dialog |
| `DELETE /api/<kind>/{id}` | Delete, with linked records |
| `POST /api/deals/{id}/move` | Stage and place in column, from a drop. Returns what it changed |
| `POST /api/deals/{id}/undo-move` | Puts back what a move changed (PIPE-9) |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Log, edit (including Done), delete |
| `GET /api/pipeline` | Cards by column, column and board totals, older-deal counts |
| `GET /api/dashboard` | Every figure on the dashboard |

Searching, sorting and paging happen in the browser: the data for one salesperson is small enough to load whole.

### Sample data

- **SEED-1** A new database is filled with: about 20 organizations across at least six industries; about 60 contacts at every status, a few with no organization; about 50 deals at every stage; about 150 activities.
- **SEED-2** Dates are worked out from the day the data is created, so it always looks current: won and lost deals spread over each of the last six months and some older than 30 days, open deals due in the months ahead, three or four late, follow-ups due this week and a handful overdue.
- **SEED-3** Every deal has the stage changes that explain its current stage, so timelines and the funnel are filled in.
- **SEED-4** The data is the same every time, apart from the dates. `npm run seed` replaces the database with it.

### Commands

`npm run dev`, `npm test` and `npm run seed`, as in `docs/TECH_STACK.md`. `docs/STATUS.md` says how to run the app.
