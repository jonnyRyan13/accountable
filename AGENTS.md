# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of the whole product as it stands today, with an index of the area files. Read it first.
- `docs/specs/`: the detail, one file per product area, such as `docs/specs/deals.md`. After `docs/spec.md`, read only the area files the current change touches.
- `docs/changes/<branch name>/`: one folder per change, named for its branch, with that change's `intent.md` (what it is for) and `plan.md` (how to build it). Read only the folder for the branch you are on. The other folders are history and may disagree with the spec.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Read it before writing code, then the file in `docs/standards/` for the part of the stack you are changing.

A change that alters what the product does updates every spec file it affects in the same change: the area files in `docs/specs/`, and `docs/spec.md` when the summary or the index changes.

## Checks

`npm run check`, from the repo root, runs every check: the format check (Ruff, Prettier), the linters (Ruff, oxlint), the type checkers (mypy, `tsc`), the backend's unit tests (pytest), the frontend's unit tests (Vitest) and the end-to-end tests (Playwright, in Chrome). It stops at the first step that fails and exits with an error, so a clean exit means everything passed. Run it before you call a piece of work finished.

`npm run check:quick` is the same without the end-to-end tests, for a fast answer while you work. `npm run format` fixes the formatting. `npm test` runs only the three test suites.

The end-to-end tests start their own servers on ports 8001 and 5174, and fail if either port is taken. If you started servers of your own on those ports, stop them and check the ports are free before `npm run check`. On Windows, stopping a Vite task can leave its `node` process holding the port.

If a check fails, fix the code. `docs/standards/tooling.md` has the rules for the tools.

Three hooks back this up, described in `docs/standards/tooling.md`: a pre-commit hook (format, lint, types, gitleaks), a stop hook that runs `npm run check:quick` when you finish a turn, and a hook that blocks edits to `.env` files.
Do not edit `.env` or `.env.*` files by any route; the user edits them by hand. `.env.example` is fine.
Do not bypass the pre-commit hook (`--no-verify`). Fix what it reports.

Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.
