# Improve the harness

Run this at Deploy, after the review fixes and before the merge. If a finding the review called Important is still open, say so before anything else.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. Find out which of those have happened before. Read the "Seen once" lists in the other `docs/changes/*/backlog.md` files and "Changes made during the build" in `docs/STATUS.md`.
3. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md or a file in docs/standards/ for the person to make. If a tool can catch it, add it to the checks instead. Ask the person first if the tool needs a new dependency or would refuse their commits.
4. Write each mistake that has happened once under "Seen once" in this change's `backlog.md`, so that the next round can count it.
5. Remove anything out of date. Leave the other folders in `docs/changes/` alone: they are history.
6. Report what you changed, what you only suggest, and what you couldn't check. A change to a rule or to a tool's settings goes in a commit of its own.
7. Improve this file, so that the next round makes a better change. Keep this as the last step.
