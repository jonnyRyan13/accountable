# Backlog: harness

Noticed while setting up the checks, and not done.

- **The end-to-end tests and `playwright.config.ts` are formatted but not linted or type-checked.** oxlint and `tsc` only cover `frontend/`. Playwright compiles them when it runs, without checking types.
- **The backend passes dicts between its layers.** `docs/standards/python.md` asks for Pydantic models or dataclasses, and for a comment beside every `Any`. mypy passes, but some `dict[str, Any]` annotations written before the standards have no comment.
- **The pipeline page keeps the board as it was at pick-up twice**: in the `origin` ref, used to put a card back, and in state, used for the figures. One owner would be better.
- **A missing key after an insert now raises `AssertionError`** in five places, where it used to raise `TypeError`. It can't happen with SQLite; a shared helper would say it once.
- **The secret scanner, the dependency scanners, the commit hooks and CI** are still to add, as `docs/standards/tooling.md` lists.
