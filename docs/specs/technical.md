# Spec: technical design

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

### Shape

- `frontend/`: React, TypeScript and Vite. One page per screen, routed in the browser.
- `backend/`: FastAPI. Serves a JSON API under `/api`. In development Vite passes `/api` requests on to it. In the built app FastAPI serves the built frontend as well, so the whole app is one web service.
- The team's data is in Postgres on Supabase, reached through SQLAlchemy Core. With `DATABASE_URL` set, the app uses it. Without it, the app uses one SQLite file, `backend/data/accountable.db`, ignored by git. The tests always use SQLite databases of their own and never touch Supabase.
- Sign-in is Supabase Auth, with an email and a password (AUTH-1 to AUTH-10). The browser holds only the Supabase address and the publishable key. The backend trusts nothing but the token.
- All rules that change data (DEAL-1 to DEAL-7, DEL-1 to DEL-3, PIPE-2) live in the backend, so the table, the form and the board can't disagree. The frontend shows the result at once and corrects itself if the server says otherwise.
- Every color is a token, defined once for light mode and once for dark mode in `frontend/src/styles/tokens.css`. Styles and charts use the tokens and never a color of their own, so switching mode changes one set of values. The theme choice is kept in the browser's local storage; the backend doesn't know about it. The only other thing the browser keeps is the sign-in itself.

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
| Reaching Postgres | psycopg |
| Changing the tables (migrations) | Alembic |
| Checking the sign-in token | PyJWT, with cryptography |
| Sign-in in the browser | @supabase/supabase-js |

### Tables in the database

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at, created_by, updated_at, updated_by |
| `contacts` | id, name, email, phone, job_title, organization_id (optional), status, created_at, created_by, updated_at, updated_by |
| `deals` | id, name, organization_id, contact_id (optional), stage, value, probability, expected_close_date, closed_on (optional), stage_before_close (optional), position, created_at, created_by, updated_at, updated_by |
| `activities` | id, type, contact_id or deal_id (exactly one), description, happened_at, follow_up_date (optional), done, created_by, updated_at, updated_by |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at, changed_by |
| `people` | id (the person's id in Supabase), name (optional), email |

Deleting is done in one transaction, so either everything in the dialog goes or nothing does. `position` is a number per stage; the backend renumbers a column when a card is dropped in it.

`created_by`, `updated_by` and `changed_by` point at `people`. They are empty on the sample data, which is how the app knows to show "Sample data" (WHO-4). `updated_at` and `updated_by` are empty until a record's first edit (WHO-3).

Every table in Supabase is locked to the browser's key: row level security is on, with no rules. Only the backend, which connects to the database directly, reaches the data.

Every change to the tables, the lock included, is a migration in the repo. Nothing is changed by hand in Supabase. Migrations run when the app starts. The unit tests make their tables in one go instead, to stay fast.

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
| `GET /api/search` | Organizations, contacts and deals whose name matches (SEARCH-2, SEARCH-3) |

Every route needs a valid sign-in and refuses without one (AUTH-1, AUTH-8).

Searching within a table, sorting and paging happen in the browser: the data for a small team is small enough to load whole. The search across all records is done by the backend (SEARCH-7).

### Sample data

- **SEED-1** A new database is filled with: about 20 organizations across at least six industries; about 60 contacts at every status, a few with no organization; about 50 deals at every stage; about 150 activities.
- **SEED-2** Dates are worked out from the day the data is created, so it always looks current: won and lost deals spread over each of the last six months and some older than 30 days, open deals due in the months ahead, three or four late, follow-ups due this week and a handful overdue.
- **SEED-3** Every deal has the stage changes that explain its current stage, so timelines and the funnel are filled in.
- **SEED-4** The data is the same every time, apart from the dates. `npm run seed` replaces the database with it.
- **SEED-5** On the local SQLite file, `npm run seed` works with no questions. When `DATABASE_URL` points at Supabase, it refuses unless it is run with an explicit extra word, so the team's data can't be replaced by accident.
- **SEED-6** A missing local SQLite file is filled with the sample data when the app starts. Supabase never is: the sample data goes in only when the guarded `npm run seed` is run by hand.

### Commands

`npm run dev`, `npm test` and `npm run seed`, as in `docs/TECH_STACK.md`. `docs/STATUS.md` says how to run the app.

`npm run dev` follows `.env`: with `DATABASE_URL` set it uses Supabase, and without it the local SQLite file.

### Settings

The settings live in `.env`, which is not in git: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and the setting that turns on the stand-in sign-in (AUTH-10). `.env.example` lists them with no values. No secret is written in the repo, and CI needs none.

### Deploying

- The team's copy runs on Render's free plan as one web service, at its `onrender.com` address. FastAPI serves the built frontend and the API.
- `render.yaml` describes the service. The Supabase settings are entered in Render's dashboard, not written in the file.
- The start command runs the migrations, then starts the app.
- Render deploys on every push to `main`.
- The database address is Supabase's session pooler, on port 5432, because Render can't reach the direct address.
