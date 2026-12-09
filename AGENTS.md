# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Tests

`npm test`, from the repo root, runs every test: the backend's unit tests (pytest), the frontend's unit tests (Vitest) and the end-to-end tests (Playwright, in Chrome). It stops at the first suite with a failing test and exits with an error, so a clean exit means everything passed. Run it before you call a piece of work finished.

Update `docs/STATUS.md` when you finish a piece of work
