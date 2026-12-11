# Coding standards

These are the rules for code in this repo. They are written for the AI agent that writes most of the code and for the people who review it.

This file is the core. It names no language, framework or tool, so it can be copied to another project unchanged. The files in `docs/standards/` apply it to this project's stack:

- [`standards/python.md`](standards/python.md): the backend
- [`standards/typescript-react.md`](standards/typescript-react.md): the frontend
- [`standards/tooling.md`](standards/tooling.md): the tools that enforce these rules, and the one command that runs them
- [`standards/examples.md`](standards/examples.md): good and bad examples for the rules marked "(example)"

Read this file, then the layer for the code you are changing.

## How the rules work

Each rule is one instruction followed by its reason. When a case comes up that the rule does not cover, apply the reason.

A tool enforces a rule wherever a tool can. If a check fails, fix the code. Do not switch off the check, and do not add an ignore comment unless it states why the rule does not apply there.

To change a rule, change it in a commit of its own and say why in the message. A rule that people keep working around is wrong or unclear, so fix the rule.

## Scope

- **Deliver what the intent and plan ask for, and nothing else.** A reviewer can only check a change against what was asked.
- **Do not fix, tidy or improve anything outside the ask, even in a file you are already editing.** Unrequested edits hide the real change and are not covered by its tests.
- **Report what you noticed and did not do.** List it under "Noticed, not done" in your end-of-work summary, and add it to `docs/changes/<branch>/backlog.md`. The summary gets it seen now; the backlog keeps it from being lost.
- **If the ask cannot be met as written, stop and say so.** Quietly delivering something different is worse than delivering nothing.

## Simplicity

- **Write the least code that meets the ask.** Every extra line has to be read, tested and maintained.
- **Do not create a shared abstraction until the same code exists in three places.** Two copies are cheaper to fix than one wrong abstraction. (example)
- **Add no option, parameter, flag or extension point that the current ask does not use.** Guesses about future needs are usually wrong and always cost something now.
- **Use an existing, well-supported library before writing your own, and give a reason for every new dependency.** Hand-rolled code is unmaintained code; an unjustified dependency is unowned risk.
- **Handle an error only where you can do something useful with it. Otherwise let it surface.** Fallbacks and catch-alls for failures that cannot happen hide the ones that do.
- **Delete code that is no longer used.** Version control keeps the history.

## Naming

- **Take names from the spec's vocabulary, and use one word per concept across the frontend, the backend and the database.** Two names for one thing make readers look for a difference that is not there. (example)
- **Write words out in full.** Only abbreviations that everyone knows, such as `id`, `url` and `api`, are allowed. A long name costs less than a wrong guess.
- **Match the name to the kind of thing.** Functions are verbs, booleans read as yes-or-no questions, collections are plural, and types and components are nouns.

## State

- **Give every fact one owner.** Two copies of a fact will disagree.
- **Compute what can be computed. Do not store it.** Stored copies of derived values go stale. (example)
- **Keep data that belongs to the server in one cache on the client, and do not copy it into local state.** The cache then owns loading, errors and refreshing in one place.
- **Keep view state that a user would expect to survive a reload or a shared link in the URL.** That covers filters, sorting, the selected tab and the open record.
- **Keep other state in the lowest place that needs it.** State held higher than necessary re-renders and couples more than it should.
- **Send each kind of data change through one function, inside one transaction.** One write path means one place to enforce the rules and one place to look when data is wrong.
- **Enforce rules that must never break in the database itself.** Application code can be bypassed; a constraint cannot.

## Testing

- **Test what a user or caller can observe, not how the code does it.** A test tied to internals fails on a harmless refactor and passes on a real bug. (example)
- **Replace only what is outside the system: other services, the network and the clock.** Use the real database and your own real modules, because a mocked collaborator proves nothing about the real one.
- **Start every bug fix with a test that reproduces the bug, and see it fail.** This proves the test catches the bug, and stops the bug coming back.
- **Write the test first for logic and data rules, and see it fail before writing the code.** A test that has never failed has not been shown to test anything. Layout and styling are exempt; end-to-end tests cover them.
- **Never weaken, skip or delete a test to make a change pass.** If the test is wrong, say so and fix it as its own change.

## Changes

- **Give each commit one purpose.** A reviewer should be able to say what a commit does in one sentence.
- **Write commit messages as Conventional Commits**, such as `feat: add activity timeline` or `fix: reject deals with no owner`. The type tells a reader, and a tool, what kind of change it is.
- **Keep refactoring and behaviour changes in separate commits.** Mixed together, neither can be reviewed.
- **Update the spec in the same change that alters what the product does.** A spec that lags the code is worse than none.

## Security and data

- **Keep secrets out of the repo.** Read them from the environment, and list each one, without its value, in an example environment file.
- **Validate everything that comes from outside at the point it enters**: requests, files, environment variables and other services' responses. Code inside that boundary can then trust its types.
- **Keep personal data, tokens and full request bodies out of logs and error messages.** Logs are copied to more places, and kept longer, than the data they describe.
- **Commit lockfiles, and scan dependencies for known vulnerabilities.** A build must be repeatable, and a dependency's flaw is your flaw.

## Required tools

Every project using these standards runs a tool in each category below. The project's `tooling.md` names the tool and the command.

| Category | What it enforces |
|---|---|
| Formatter | Layout and style, so nobody discusses them |
| Linter | Known mistakes and banned patterns |
| Type checker | Strict types, with no untyped escape hatches |
| Tests | Unit tests and end-to-end tests |
| Secret scanner | No keys or tokens in commits |
| Dependency scanner | No known-vulnerable packages |
| Commit message check | Conventional Commits |

One command runs all of them. Run it before you call a piece of work finished. A pre-commit hook runs the fast checks, and CI runs everything.
