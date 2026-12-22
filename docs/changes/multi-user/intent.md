# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. A search box in the top bar finds any organization, contact or deal. A menu under your initials holds the theme, light, dark or system, and signing out.

## Constraints

### Data

- The data lives in Postgres on Supabase, still through SQLAlchemy Core. The tests keep their own SQLite databases.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- With DATABASE_URL set, npm run dev uses Supabase. Without it, npm run dev uses the local SQLite file, as it does now.
- npm run seed refuses to replace the data in Supabase unless it is run with an explicit extra word, so the team's data can't be wiped by accident. On the local SQLite file it works as it does now.
- The app never fills Supabase with sample data by itself. The sample data goes in only when the guarded npm run seed is run by hand.
- Every table in Supabase is locked to the browser's key (row level security on, with no rules), so only the backend reaches the data.
- Every change to the tables, the lock included, goes through the app's own migrations. Nothing is changed by hand or through the Supabase connection in the terminal, which is used only to read.
- Migrations run when the app starts. The unit tests still make their tables in one go, to stay fast.

### Sign-in

- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- The backend checks the token itself, with the project's public keys, fetched from Supabase and kept for ten minutes. It doesn't ask Supabase on every request.
- There's no sign-up page. People are added in Supabase's dashboard.
- A person stays signed in after a refresh and a browser restart, until they sign out. When the sign-in runs out they see the sign-in screen, and then land back on the page they were on.
- When the sign-in service can't be reached, the sign-in screen says so and asks the person to check their connection and try again.
- A failed sign-in says "Email or password is wrong." without saying which. The screen has one line for a forgotten password: ask whoever added you.
- A stand-in sign-in, with two fixed people and no password, exists for the tests and for running on the local SQLite file. It is on only when a setting turns it on. With neither it nor the Supabase settings, the app refuses to start. With it switched on and DATABASE_URL pointing at Supabase, the app refuses to start.
- The end-to-end tests and ui-check sign in with the stand-in, without anyone's real password, and never touch Supabase. CI needs no secrets.

### Who did what

- Each organization, contact, deal and activity records who added it and who last changed it. A stage change records who made it.
- It shows on record pages and on timeline entries, such as "Added by Dana on 7 Dec 2026, last changed by Sam on 9 Dec 2026" and "Moved from Proposal to Negotiation by Dana". It doesn't show in the tables, on the Dashboard or on Pipeline cards.
- "Last changed" shows only after a record's first edit.
- A person is shown by the name in their sign-in token when it carries one, or by their email when it doesn't. Supabase's dashboard has no box to type a name into (`research.md`, section 2), so until a way to set one is chosen, everyone shows by their email. The initials on the menu come from the same text. The sample data shows "Sample data" as who added it.
- The initials are the first letters of the first and last words of a name, or the first two letters of an email.
- Any saved change counts as "last changed", including a "Done" tick on a follow-up and a move on the pipeline. A stage change from the sample data names nobody.
- Accountable keeps its own list of people, refreshed each time someone signs in, so a record still shows a person's name after they are removed from Supabase.

### Search

- Search ignores case and works the same on SQLite and Postgres.
- It matches names only: an organization's name, a contact's name and a deal's name. Every deal counts, Won and Lost too.
- Results show in a list under the box as you type, grouped by kind, at most five of each. Clicking one opens the record. The arrow keys move through the list, Enter opens and Escape closes.
- The groups go in the order Organizations, Contacts, Deals, each in order of name. Opening a result clears the box. When nothing matches, the list reads "No matches."

### Theme and layout

- The theme moves from the dark mode button into the menu. System follows the device's setting. A browser with no saved choice starts on System. A choice made with the old button is kept. On System, the app changes with the device's setting while it is open.
- The menu shows who is signed in.
- The top bar, the menu and the sign-in screen are chosen from mockup options before the plan is written. The mockups go in docs/changes/multi-user/mockups/. Chosen on 22 December 2026: final.html, with the bar, search list and menu of option A and the sign-in screen of option B.

### Running and deploying

- Accountable now needs an internet connection, for Supabase. The tests still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Render deploys on every push to main. Jon creates the service in Render's dashboard and enters the settings.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies beyond these four, unless the plan makes the case for one: psycopg (SQLAlchemy needs a driver for Postgres), PyJWT with cryptography (checking the token), @supabase/supabase-js (sign-in in the browser) and Alembic (migrations).

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a password reset.
- A separate page of search results.
- A warning when two people edit the same record.

## Known limits

- When two people save the same record at the same moment, the last save wins, with no warning.
- Deleting a record leaves no trace of who deleted it.
- Render's free plan puts the app to sleep after 15 minutes with no visits. The next visit waits about a minute.

## Still to find out

- Which kind of key the Supabase project signs tokens with. Checking a token with public keys needs the newer kind; if the project is on the old kind, Jon switches it in Supabase's dashboard. Checked at the start of the plan.
  - Answer: the project publishes one public key of the newer kind, ES256, and the backend checks tokens with it (`research.md`, section 1). Still open: whether that key is the one signing now. The first real sign-in settles it, and no real token has been read yet.
- Where a name typed in Supabase's dashboard ends up, and whether it reaches the token. Tested on the project during the build. The email is the fallback either way.
  - Answer: the dashboard has no box for a name. A name kept under `name` in the person's details (`user_metadata`) reaches the token, and the backend reads it there (`research.md`, section 2). It was not tested on the project during the build, because nobody there has a name yet. Still open: how a name gets set at all.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, System follows the device's setting, and a browser with no saved choice starts on System.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
