# Backlog: harness

Noticed while setting up the checks and the hooks, and not done.

- **The end-to-end tests and `playwright.config.ts` are formatted but not linted or type-checked.** oxlint and `tsc` only cover `frontend/`. Playwright compiles them when it runs, without checking types.
- **The backend passes dicts between its layers.** `docs/standards/python.md` asks for Pydantic models or dataclasses, and for a comment beside every `Any`. mypy passes, but some `dict[str, Any]` annotations written before the standards have no comment.
- **The pipeline page keeps the board as it was at pick-up twice**: in the `origin` ref, used to put a card back, and in state, used for the figures. One owner would be better.
- **A missing key after an insert now raises `AssertionError`** in five places, where it used to raise `TypeError`. It can't happen with SQLite; a shared helper would say it once.
- **The dependency scanners and the commit message hook** are still to add, as `docs/standards/tooling.md` lists.
- **gitleaks only runs in the pre-commit hook**, on the staged changes. It is not in `npm run check`, and nothing scans the commits already made.
- **gitleaks is installed by hand.** `npm install` does not fetch it. The hook fails the commit when it is missing. Its fallback path is for winget on Windows only.
- **The pre-commit type checks miss a commit that only deletes files.** mypy and `tsc` start when a matching file is staged, and lefthook leaves deletions out of the staged files. `npm run check:quick` catches it.
- **The `prepare` script needs lefthook**, so an install without dev dependencies (`npm ci --omit=dev`) would fail at that step. Nothing here does that today.
- **The stop hook runs on every finished turn**, even one that only answered a question, and each takes about a minute. It has no "nothing changed" shortcut.
- **The stop hook blocks once a turn.** After the agent's fix, the next stop goes through without the checks being run again, so a fix that didn't work is not caught until the following turn.
- **The stop hook does not cover subagents, interrupted turns or turns that end on an API error.** Claude Code fires other events for those (`SubagentStop`, `StopFailure`). If the hook crashes or passes its 600-second timeout, the agent just stops.
- **The `.env` hook's check of shell commands is best effort.** It misses a script that opens the file itself (`python -c`, `node -e`), a path built from a variable, and commands that never name the file (`git clean -fdx`, `git reset --hard`). Only a sandbox would stop those.
- **The `.env` hook errs on the side of blocking.** `.env.sample`, `.env.example.bak` and `mv .env .env.bak` are refused. Only `.env.example` is let through.
- **The agent can still read `.env` files.** Only edits were asked for. `Read(.env)` deny rules would close that.
- **The `.env` deny rule covers the folder the session starts in**, not the whole machine.
- **The hook scripts in `.claude/hooks/` are not formatted or linted.** `.prettierignore` skips `.claude/`, and oxlint only covers `frontend/`.
- **Neither agent hook has been seen firing in a live Claude Code session.** They were tested by piping hook input into the scripts, and the stop hook was not run against the real `npm run check:quick`. To confirm: ask the agent to edit `.env`, and end a turn with a lint error in the tree. A session that was already open may need a restart to pick the hooks up.
- **An untracked file named `uv` is at the repo root.** It looks like stray output from a test run. Check it and delete it before committing.
- **CI has not run yet.** `.github/workflows/ci.yml` was written on Windows and has never run on GitHub, so its first push is its first test. It runs on pushes only, so a pull request from a fork is not checked. gitleaks is downloaded by version number without a checksum check, and the actions are pinned to version tags, not commit hashes.
