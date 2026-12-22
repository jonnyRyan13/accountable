# Tooling

This names the tool for each category that [`../STANDARDS.md`](../STANDARDS.md) requires, and says how they are run.

**Status: the formatters, linters, type checkers, tests, the secret scanner, the pre-commit hook, the agent hooks and CI are set up.** The "In place" column shows what the repo has today. Everything marked "To add" is a proposal, and wiring it up is a separate change.

## The tools

| Category | Backend (Python) | Frontend (TypeScript) | In place |
|---|---|---|---|
| Formatter | Ruff (`ruff format`) | Prettier | Yes |
| Linter | Ruff (`ruff check`) | oxlint, where a warning fails | Yes |
| Type checker | mypy, strict mode | `tsc`, `strict` on | Yes |
| Unit tests | pytest | Vitest | Yes |
| End-to-end tests | Playwright, for the whole app | | Yes |
| Secret scanner | gitleaks, on the staged changes of every commit | | Yes, in the pre-commit hook |
| Dependency scanner | pip-audit | `npm audit` | To add |
| Commit message check | commitlint, for the whole repo | | To add |

The tools were chosen to be popular, fast and already close to what the repo uses. Ruff covers formatting and linting in one tool. oxlint stays because it is already configured.

Ruff and mypy check `backend/`, and their settings are in `pyproject.toml`. Prettier checks the frontend, the end-to-end tests and the config files at the root; its settings are in `.prettierrc.json`, and `.prettierignore` lists what it leaves alone (the course's folders and the Markdown documents). Lines are 120 characters in both languages.

## One command

`npm run check` runs the formatters, linters, type checkers and tests above and fails if any of them fails. gitleaks runs in the pre-commit hook only. The dependency scanners and the commit message check are not in place yet.

| Command | Does |
|---|---|
| `npm run check` | Everything: the format check, the linters, the type checkers, the unit tests, then the end-to-end tests |
| `npm run check:quick` | The same without the end-to-end tests, for a fast answer while working |
| `npm run format` | Fixes the formatting, with Ruff and Prettier |

Each step can also be run alone: `npm run format:check`, `npm run lint`, `npm run typecheck` and `npm test` (the three test suites).

The callers use the same tools, so a change that passes in one place passes in all of them:

| Caller | What it runs | When | In place |
|---|---|---|---|
| The agent, or a person | `npm run check`, all of it | Before calling a piece of work finished | Yes |
| Pre-commit hook | The fast checks: formatter, linter, type checker, secret scanner | On every commit | Yes |
| Agent stop hook | `npm run check:quick` | When the agent finishes a turn | Yes |
| Commit message hook | commitlint | On every commit | To add |
| CI | gitleaks across the whole history, then `npm run check:quick`, so everything except the end-to-end tests (`.github/workflows/ci.yml`) | On every push to any branch | Yes |

## The hooks

There are three. One is a git hook, run by [lefthook](https://lefthook.dev). Two are Claude Code hooks, which only run inside that agent.

**The pre-commit hook** is in `lefthook.yml`. It works on the staged files and runs no tests, so a commit takes a few seconds.

1. It formats the staged files with Ruff and Prettier, and stages what the formatter changed. If the formatter fails, nothing else runs.
2. It then runs these together: `ruff check` and oxlint on the staged files, mypy and `tsc` on the whole project, and gitleaks on the staged changes.

mypy and `tsc` only run when a file they cover is staged. A commit that only deletes files does not start them; `npm run check:quick` still catches that.

**The stop hook** is `.claude/hooks/stop-check.mjs`. When the agent finishes a turn it runs `npm run check:quick`. If that fails, the agent is kept working and is given the failing step and the end of the output. It blocks once a turn: the agent's next stop goes through without the checks being run again, so it can't loop. It runs for the main agent only, not for subagents, and not when a turn is interrupted.

**The `.env` hook** is `.claude/hooks/block-env.mjs`. It refuses any edit by the agent to a file named `.env` or `.env.*`, in any folder. `.env.example` can be edited. The Edit and Write tools are checked exactly. Shell commands are checked as well as they can be: a plain write such as `echo X >> .env` is caught, but a script that opens the file itself is not. A deny rule in `.claude/settings.json` backs the hook up. Reading a `.env` file is not blocked.

Both agent hooks are wired up in `.claude/settings.json`.

Two more hooks belong to one subagent each. They are wired up in that subagent's file in `.claude/agents/`, so they run only for it:

- **The reviewer's read-only hook** is `.claude/hooks/reviewer-read-only.mjs`. It lets the `reviewer` subagent run a Bash command only if every part of it is on a list of commands that only read (`git diff`, `git log`, `git show`, `grep`, `ls` and the like). Anything else is refused, including a redirect to a file and a command inside another.
- **The ui-check screenshot hook** is `.claude/hooks/ui-check-screenshots.mjs`. It refuses a Playwright tool call from the `ui-check` subagent that would save a file outside `.playwright-mcp/`, and a screenshot with no filename.

### On a new clone

- `npm install` puts the pre-commit hook in place: the root `prepare` script runs `lefthook install`.
- gitleaks is not an npm package, so install it yourself. On Windows: `winget install Gitleaks.Gitleaks`. On macOS: `brew install gitleaks`. Other systems: see https://github.com/gitleaks/gitleaks. Then open a new terminal. Without gitleaks the hook fails the commit and says so; it never skips the scan.
- The agent hooks need nothing but Node.js. Claude Code reads them from `.claude/settings.json`.

### When a hook fails

Fix the code and commit again. Do not skip the hook with `git commit --no-verify`.

## Rules for using the tools

- **Fix the code, not the check.** Do not lower a rule's severity, add a path to an ignore list or skip a hook to get a change through.
- **An ignore comment must name the rule and say why.** `# noqa`, `// oxlint-disable` and `# type: ignore` on their own are not accepted.
- **Change tool configuration in a commit of its own**, with the reason in the message.
- **Let the formatter decide layout.** Do not format by hand and do not discuss formatting in review.

## To set this up

Done: Ruff, Prettier, mypy in strict mode, `strict` set in the tsconfig files, `npm run check`, the pre-commit hook with gitleaks in it, the two agent hooks, and the CI workflow.

This is the follow-up work that remains:

1. Add pip-audit and `npm audit` to `npm run check`.
2. Add the commit message hook (commitlint).
