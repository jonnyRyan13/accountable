# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches, and its `plan.md` say, with nothing missing and nothing extra.
- **Spec kept up to date:** every area file in `docs/specs/` that the change affects is updated in the same change, and `docs/spec.md` when the summary or the index changes.
- **Follows STANDARDS.md:** the change follows `docs/STANDARDS.md` and the files in `docs/standards/` for the parts of the stack it touches.
- **Code the spec doesn't describe:** flag any behavior in the code that neither `docs/spec.md` nor an area file in `docs/specs/` describes.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data, or breaks a rule in AGENTS.md, `docs/STANDARDS.md` or `docs/standards/`.

## Nits

A nit is a small point, such as style or naming that the standards don't cover, that doesn't block the merge. Report at most five per review.