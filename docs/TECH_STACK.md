This project will use the following high level technical stack:

1. Node.js 26, the current LTS / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend reaches the database through SQLAlchemy Core with no raw SQL.

- **The data.** The team's data is in Postgres on Supabase. For development and for the tests, the backend uses a local SQLite file instead, and fills it with the sample data when the file is new. Supabase is never filled by the app itself.
- **Sign-in.** Supabase Auth, with an email and a password. The backend checks each request's token itself. A stand-in sign-in, with two fixed people and no password, is there for the tests and for running on the local SQLite file.
- **Changes to the tables** are Alembic migrations in `backend/migrations/`, run when the app starts.
- **Deploying.** The team's copy runs on Render as one web service: FastAPI serves the built frontend and the API. `render.yaml` describes it.

The libraries this needs: psycopg (reaching Postgres), Alembic (migrations), PyJWT with cryptography (checking the sign-in token), `@supabase/supabase-js` (sign-in in the browser) and `@radix-ui/react-dropdown-menu` (the user menu).

The settings, such as the database's address and the Supabase project's address and publishable key, live in `.env`, which git ignores. `.env.example` lists them with no values. No key or password is written in the repo.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm run start` builds the frontend and runs the built app as one server, the way Render runs it
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data. On Supabase it refuses without an explicit extra word

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use SQLite databases of their own and the stand-in sign-in, so running them never changes your data, never reaches Supabase and needs no internet connection.
