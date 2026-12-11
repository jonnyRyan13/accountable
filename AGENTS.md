# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read it first.
- `docs/changes/<branch name>/`: one folder per change, named for its branch, with that change's `intent.md` (what it is for) and `plan.md` (how to build it). Read only the folder for the branch you are on. The other folders are history and may disagree with the spec.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

A change that alters what the product does updates `docs/spec.md` in the same change.

## Tests

`npm test`, from the repo root, runs every test: the backend's unit tests (pytest), the frontend's unit tests (Vitest) and the end-to-end tests (Playwright, in Chrome). It stops at the first suite with a failing test and exits with an error, so a clean exit means everything passed. Run it before you call a piece of work finished.

Update `docs/STATUS.md` when you finish a piece of work
