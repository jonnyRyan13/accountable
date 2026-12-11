# Tooling

This names the tool for each category that [`../STANDARDS.md`](../STANDARDS.md) requires, and says how they are run.

**Status: the formatters, linters, type checkers and tests are set up.** The "In place" column shows what the repo has today. Everything marked "To add" is a proposal, and wiring it up is a separate change.

## The tools

| Category | Backend (Python) | Frontend (TypeScript) | In place |
|---|---|---|---|
| Formatter | Ruff (`ruff format`) | Prettier | Yes |
| Linter | Ruff (`ruff check`) | oxlint, where a warning fails | Yes |
| Type checker | mypy, strict mode | `tsc`, `strict` on | Yes |
| Unit tests | pytest | Vitest | Yes |
| End-to-end tests | Playwright, for the whole app | | Yes |
| Secret scanner | gitleaks, for the whole repo | | To add |
| Dependency scanner | pip-audit | `npm audit` | To add |
| Commit message check | commitlint, for the whole repo | | To add |

The tools were chosen to be popular, fast and already close to what the repo uses. Ruff covers formatting and linting in one tool. oxlint stays because it is already configured.

Ruff and mypy check `backend/`, and their settings are in `pyproject.toml`. Prettier checks the frontend, the end-to-end tests and the config files at the root; its settings are in `.prettierrc.json`, and `.prettierignore` lists what it leaves alone (the course's folders and the Markdown documents). Lines are 120 characters in both languages.

## One command

`npm run check` runs every tool marked "Yes" above and fails if any of them fails. The scanners and the commit message check are not in it yet.

| Command | Does |
|---|---|
| `npm run check` | Everything: the format check, the linters, the type checkers, the unit tests, then the end-to-end tests |
| `npm run check:quick` | The same without the end-to-end tests, for a fast answer while working |
| `npm run format` | Fixes the formatting, with Ruff and Prettier |

Each step can also be run alone: `npm run format:check`, `npm run lint`, `npm run typecheck` and `npm test` (the three test suites).

Three callers use the same command, so a change that passes in one place passes in all of them:

| Caller | What it runs | When |
|---|---|---|
| The agent, or a person | `npm run check`, all of it | Before calling a piece of work finished |
| Pre-commit hook | The fast checks: formatter, linter, type checker, secret scanner | On every commit |
| Commit message hook | commitlint | On every commit |
| CI | `npm run check`, all of it | On every push and pull request |

## Rules for using the tools

- **Fix the code, not the check.** Do not lower a rule's severity, add a path to an ignore list or skip a hook to get a change through.
- **An ignore comment must name the rule and say why.** `# noqa`, `// oxlint-disable` and `# type: ignore` on their own are not accepted.
- **Change tool configuration in a commit of its own**, with the reason in the message.
- **Let the formatter decide layout.** Do not format by hand and do not discuss formatting in review.

## To set this up

Done: Ruff, Prettier, mypy in strict mode, `strict` set in the tsconfig files, and `npm run check`.

This is the follow-up work that remains:

1. Add gitleaks, pip-audit and `npm audit` to `npm run check`.
2. Add the pre-commit and commit message hooks.
3. Add a CI workflow that runs `npm run check`.
