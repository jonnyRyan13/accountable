# Spec: technical design

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

### Shape

- `frontend/`: React, TypeScript and Vite. One page per screen, routed in the browser.
- `backend/`: FastAPI. Serves a JSON API under `/api`. In development Vite passes `/api` requests on to it. In the built app FastAPI serves the built frontend as well, so the whole app is one web service (see The built app, below).
- The team's data is in Postgres on Supabase, reached through SQLAlchemy Core. With `DATABASE_URL` set, the app uses it. Without it, the app uses one SQLite file, `backend/data/accountable.db`, ignored by git. The tests always use SQLite databases of their own and never touch Supabase. `DATABASE_URL` must be a Postgres address (AUTH-10). The connection to Supabase is encrypted: the app asks for `sslmode=require` unless the address sets `sslmode` itself.
- Sign-in is Supabase Auth, with an email and a password (AUTH-1 to AUTH-10). The browser holds only the Supabase address and the publishable key, which it gets from `GET /api/sign-in`, and it loads Supabase's library only when the stand-in is off. The backend trusts nothing but the token.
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
| The user menu (MENU-1, MENU-2) | @radix-ui/react-dropdown-menu |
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

Every change to the tables, the lock included, is a migration in the repo, in `backend/migrations/`. Nothing is changed by hand in Supabase. Migrations run when the app starts, and again before `npm run seed` fills the tables. The unit tests make their tables in one go instead, to stay fast. A local SQLite file from before there were migrations is taken as already holding the first one, so it is brought up to date without losing its records.

The lock is Postgres only: on SQLite the migration skips it. It covers every table, the migrations' own `alembic_version` included.

### API

| Method and path | Does |
|---|---|
| `GET /api/organizations`, `/contacts`, `/deals` | Lists, with the counts and names each table needs |
| `GET /api/<kind>/{id}` | One record with its linked records and timeline, and the names of who added it and who last changed it |
| `POST /api/<kind>`, `PATCH /api/<kind>/{id}` | Add, edit |
| `GET /api/<kind>/{id}/delete-preview` | The counts for the delete dialog |
| `DELETE /api/<kind>/{id}` | Delete, with linked records |
| `POST /api/deals/{id}/move` | Stage and place in column, from a drop. Returns what it changed |
| `POST /api/deals/{id}/undo-move` | Puts back what a move changed (PIPE-9) |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Log, edit (including Done), delete |
| `GET /api/pipeline` | Cards by column, column and board totals, older-deal counts |
| `GET /api/dashboard` | Every figure on the dashboard |
| `GET /api/search?q=` | Organizations, contacts and deals whose name matches (SEARCH-2, SEARCH-3): three lists, each result with its `id`, `name` and `detail`. `detail` is `""` when there is none |
| `GET /api/sign-in` | How to sign in: the stand-in's two people, or the Supabase address and publishable key |
| `GET /api/me` | The signed-in person's name and email. The name is empty when they have none |
| `GET /api/health` | Says the app is up. Gives out nothing else |

Every route needs a valid sign-in and refuses without one, except `GET /api/health` and `GET /api/sign-in` (AUTH-1, AUTH-8). A refusal is a 401. When the backend can't fetch the keys that check a sign-in, the answer is a 503.

Every answer that holds one organization, contact or deal (get, add, edit, move and undo) carries `created_by_name` and `updated_by_name`: the text to show for each person, or nothing where nobody is recorded (WHO-2 to WHO-4). A timeline entry carries `created_by_name` for an activity and `changed_by_name` for a stage change. The lists and the pipeline's cards carry only the ids, `created_by` and `updated_by`, because nothing there shows a name. So does the answer to logging or editing an activity: the page reads the name from the timeline.

Searching within a table, sorting and paging happen in the browser: the data for a small team is small enough to load whole. The search across all records is done by the backend (SEARCH-7).

### Sample data

- **SEED-1** A new database is filled with: about 20 organizations across at least six industries; about 60 contacts at every status, a few with no organization; about 50 deals at every stage; about 150 activities.
- **SEED-2** Dates are worked out from the day the data is created, so it always looks current: won and lost deals spread over each of the last six months and some older than 30 days, open deals due in the months ahead, three or four late, follow-ups due this week and a handful overdue.
- **SEED-3** Every deal has the stage changes that explain its current stage, so timelines and the funnel are filled in.
- **SEED-4** The data is the same every time, apart from the dates. `npm run seed` replaces every organization, contact, deal, activity and stage change with it, and leaves the list of people alone (WHO-5). On Postgres it also moves each table's id counter past the sample rows, so the next record added gets an id that is free.
- **SEED-5** On the local SQLite file, `npm run seed` works with no questions. When `DATABASE_URL` points at Supabase, it refuses unless it is run with an explicit extra word, `npm run seed -- --replace-team-data`, so the team's data can't be replaced by accident.
- **SEED-6** A missing local SQLite file is filled with the sample data when the app starts. Supabase never is: the sample data goes in only when the guarded `npm run seed` is run by hand.

### Commands

`npm run dev`, `npm test` and `npm run seed`, as in `docs/TECH_STACK.md`. `docs/STATUS.md` says how to run the app.

`npm run dev` follows `.env`: with `DATABASE_URL` set it uses Supabase, and without it the local SQLite file. With no `.env`, or one that sets up no sign-in, it refuses to start (AUTH-10); a copy of `.env.example` is enough to run on the local SQLite file.

`npm run start` builds the frontend, then runs the built app as Render does: one server, on port 8000, serving the frontend and the API. It follows `.env` in the same way.

Only these three commands read `.env`: `npm run dev`, `npm run start` and `npm run seed`. They start through `backend/app/local.py`, which loads the file and hands over. A setting already set in the shell wins over the file. The tests and Render start `backend.app.main` directly, which never reads a `.env` file.

The server's access log is switched off (`--no-access-log`) in `npm run dev`, in `npm run start` and on Render, because a search's address holds what was typed, which can be a person's name.

### The built app

When `frontend/dist` holds a build as the backend starts, the backend serves it. It looks once, at the start; with no build there, as in the tests, it serves the API alone. `npm run start` makes the build. One left there by an earlier `npm run start` is served by `npm run dev`'s backend too, on port 8000; the frontend that `npm run dev` runs on its own port comes from Vite and is not changed by it.

- Any address outside `/api` that isn't a file in the build gets the app's page, so a refresh on `/deals/31` works.
- The page is sent with `Cache-Control: no-cache`, so a browser picks up a new build. The scripts and styles have a hash of their contents in their names.
- A missing file under `/assets/` answers 404, not the page: a script from an older build fails plainly.
- An address under `/api` that is no route answers 404 in JSON, never the page.
- The build answers only a read (`GET` or `HEAD`) that no route of the API answers. Every route of the API answers as it does with no build, a wrong method (405) included.
- An address that could name something outside the build's folder is never looked up on the disk: one with `..` as a part, a `\`, a `:` or a second `/` at its start. It gets the page, or the 404 under `/assets/`, as a missing file does.

FastAPI's own pages, `/docs`, `/redoc` and `/openapi.json`, are switched off: they need no sign-in, and `/docs` loads scripts from another site.

### Settings

The settings live in `.env`, which is not in git: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and `ACCOUNTABLE_STAND_IN=1`, which turns on the stand-in sign-in (AUTH-10). `.env.example` lists them: the three Supabase settings with no values, and the stand-in switched on, so a copy of it runs the app on the local SQLite file.

`ACCOUNTABLE_DB` names an SQLite file and wins over `DATABASE_URL`. The tests set it, so they can never reach Supabase.

No secret is written in the repo, and CI needs none.

### Deploying

- The team's copy runs on Render's free plan as one web service, at its `onrender.com` address. FastAPI serves the built frontend and the API.
- `render.yaml` describes the service. The Supabase settings are entered in Render's dashboard, not written in the file.
- The build command installs both sides from their lock files and builds the frontend. The start command starts the app, which runs the migrations as it starts, on the port Render gives it. The stand-in is never set there.
- Render checks the app with `GET /api/health`.
- Render deploys on every push to `main`.
- Node's version for the build is pinned by `engines.node` in the root `package.json`, and Python's by `.python-version`.
- The database address is Supabase's session pooler, on port 5432, because Render can't reach the direct address.
