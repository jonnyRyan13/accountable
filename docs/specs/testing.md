# Spec: testing

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

- Backend unit tests (pytest) for every rule about a record (`organizations.md`, `contacts.md`, `deals.md`, `activities.md` and Deleting in `general.md`): probabilities, close dates, reopening, each delete rule and its counts, the dashboard's figures and the funnel. Also: every route refusing a request with no valid sign-in, who added and last changed each kind of record, and search by part of a name in any case.
- Frontend unit tests (Vitest) for money and date formatting, late and overdue checks, and the totals the board shows while a card moves.
- End-to-end tests (Playwright) for what a salesperson does in each section: add, search, sort, edit and delete in each table; the status filter; a drag between columns and within one, checked again after a refresh; a move to Won and back; logging an activity and marking a follow-up done; the dashboard after a deal is won; signing in and out, and seeing only the sign-in screen when signed out; finding an organization, a contact and a deal with the search box; choosing each theme in the menu, with the choice still there after a reload and System following the device's setting.
- The end-to-end tests and `ui-check` sign in with the stand-in (AUTH-9), without anyone's real password. No test touches Supabase or needs an internet connection, whatever is in `.env`, and CI needs no secrets.
- Every unit test runs in under a second on the development computer, because CI runs on a much slower machine.
- Before a change is called done, someone uses what it touched in a real browser, the way a salesperson would, checks each screen by eye against `look-and-feel.md`, in light mode and in dark mode, and sees no errors in the console. Passing tests is necessary, but it isn't enough.
