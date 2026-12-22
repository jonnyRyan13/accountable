# Spec: testing

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

- Backend unit tests (pytest) for every rule about a record (`organizations.md`, `contacts.md`, `deals.md`, `activities.md` and Deleting in `general.md`): probabilities, close dates, reopening, each delete rule and its counts, the dashboard's figures and the funnel.
- Frontend unit tests (Vitest) for money and date formatting, late and overdue checks, and the totals the board shows while a card moves.
- End-to-end tests (Playwright) for what a salesperson does in each section: add, search, sort, edit and delete in each table; the status filter; a drag between columns and within one, checked again after a refresh; a move to Won and back; logging an activity and marking a follow-up done; the dashboard after a deal is won; switching to dark mode and back, with the choice still there after a reload.
- Before a change is called done, someone uses what it touched in a real browser, the way a salesperson would, checks each screen by eye against `look-and-feel.md`, in light mode and in dark mode, and sees no errors in the console. Passing tests is necessary, but it isn't enough.
