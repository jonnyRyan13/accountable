# TypeScript and React standards (frontend)

This applies [`../STANDARDS.md`](../STANDARDS.md) to the frontend: TypeScript, React, Vite, TanStack Query, React Router and Vitest. Read the core first. Rules there are not repeated here.

## Types

- **Keep `strict` on.** It is the difference between types that are checked and types that are decoration.
- **Do not use `any`, `as` casts, `!` non-null assertions or `@ts-expect-error` without a comment saying why.** Each one tells the compiler to stop checking.
- **Use `unknown` for a value whose type is not yet known, and narrow it before use.**
- **Define the type of each API response once, next to the API client, and import it everywhere else.** A second definition will drift from the first.
- **Model "one of several states" as a union of string literals or a discriminated union, not as several booleans.** Booleans allow combinations that should be impossible, such as loading and failed at once.

## State

Choose where a piece of state lives by asking these questions in order. Stop at the first "yes".

| Question | Where it lives |
|---|---|
| Can it be computed from props or other state? | Nowhere. Compute it during render. |
| Does it come from the API? | TanStack Query |
| Should it survive a reload or a shared link? | The URL, through React Router |
| Does only one component use it? | `useState` in that component |
| Do a few nearby components use it? | `useState` in their closest common parent |

- **Do not copy query data into `useState`.** Read it from the query each render. A copy does not update when the cache does. (example in [`examples.md`](examples.md))
- **Do not use `useEffect` to set state from other state or props.** Compute the value during render instead. An effect that syncs state causes an extra render with stale values in between.
- **Change server data with a mutation, and invalidate the affected queries when it succeeds.** Do not patch local copies by hand.
- **Keep query keys in one place, built by functions.** A mistyped key is a silent cache miss or a missed invalidation.
- **Keep form input in local state while the user is editing, and send it on submit.** A form in progress is the one case where a local copy of server data is correct.
- **Add no global store or context for state until two distant parts of the app need the same client-only state.** Most state in this app is server data or URL state.

## Components

- **Give a component one job.** Split it when it both fetches data and lays out a complex view, or when it needs a comment to separate its sections.
- **Render the loading, empty and error states of every query on purpose.** A view that handles only the success case shows a blank screen for the other three.
- **Use the existing shared components and libraries before writing a new one**: the data table, the dialogs, the charts and the drag-and-drop library.
- **Use semantic elements and accessible names**: `button` for actions, `a` for navigation, and a label for every input. Tests find elements the same way a screen reader does, so this is also what makes the UI testable.

## Tests

- **Find elements by role, label or text, as a user would.** Do not select by class name or test ID unless nothing else works.
- **Drive the component with user events and assert on what is shown.** Do not assert on state, props or how many times something rendered.
- **Mock the network, not the API client or the hooks.** The client and hooks are the code under test.

## Naming and layout

- **Name components and types in `PascalCase`, functions and variables in `camelCase`, and hooks `useSomething`.**
- **Name a component file after the component it exports, and put one component in each file.** Small helpers used only by that component may stay with it.
- **Use the spec's words for entities and fields, matching the API.** Do not rename a field on its way from the backend to the screen.
