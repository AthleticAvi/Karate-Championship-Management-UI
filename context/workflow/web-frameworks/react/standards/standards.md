# React standards

Applies when: writing or reviewing a React component or Hook; a react-hooks or jsx-a11y lint error; lazy with a named export; StrictMode; an effect or request running twice in development; side effects in render; useEffect; resetting state; subscribing to an outside store; an error boundary; list keys; naming a component or Hook; typing props
Status: enforced
Scope: framework level only. Language rules live with the language.
Builds on: `languages/typescript/standards/standards.md`

## Index

- [checks] What checks each rule
- [framework-first] Framework first
- [pure] Components and Hooks are pure
- [hooks] Rules of Hooks
- [strict-mode] StrictMode wraps the whole app
- [components] Components and Hooks
- [verify] Verify
- [sources] Sources

## [checks] What checks each rule

Each rule below says "Checked by:" with the lint rule that refuses it, or "Review-only".

- **`eslint-plugin-react-hooks`, its `recommended` flat config,** on every source file, `.ts`
  included, so custom Hooks are checked too. Keep the whole preset: new recommended rules arrive
  with an upgrade. `exhaustive-deps`, `incompatible-library` and `unsupported-syntax` are set to
  warn, and fail only under `--max-warnings 0`.
- **`eslint-plugin-jsx-a11y`, its `strict` flat config:** accessibility in JSX, such as an image
  without `alt`. Version 6.10.2 declares ESLint 9 as its highest peer: see `[peers]` in
  `languages/typescript/tooling/npm.md`.
- StrictMode is a development aid, not a check: it exposes an impure render or a missing cleanup
  only on the screens someone opens. See `[strict-mode]`.

## [framework-first] Framework first

- Before writing a component or Hook, look for one in React and in the installed libraries. A
  library component that already does the job is used, not rewritten with an Effect.
- A side effect belongs in an event handler. An Effect is the last resort, for synchronising with
  something outside React when no event causes the change. Checked by: `set-state-in-effect`,
  which refuses calling `setState` synchronously in an Effect; the rest is review-only.

| Need | Use this | Never hand-roll |
|---|---|---|
| A value computed from props or state | compute it during render | a copy in state, kept in sync by an Effect |
| Reset a subtree's state when an input changes | a different `key` on it | an Effect that sets state back |
| Read an outside store that changes | `useSyncExternalStore` | an Effect that subscribes and copies into state |
| Identify list items | a stable `key` from the data | the array index, when items move, insert or delete |

The table is review-only.

## [pure] Components and Hooks are pure

The Rules of React, the framework form of `[functional]` in `design/principles.md`.

- The same props, state and context give the same output. Render reads no clock, random value or
  global that can change. Checked by: `purity`, for functions it knows are impure, such as a clock
  or a random value. Reading a global is review-only.
- No side effect during render: no request, subscription, timer or write outside the component.
  Checked by: `globals` for a write to a global, `refs` for reading or writing a ref, and
  `set-state-in-render` for setting state. A request, subscription or timer is review-only.
- Props, state, Hook arguments and Hook results are immutable: never change them, build a new
  value. A value passed to JSX is never changed afterwards. Checked by: `immutability`.
- Changing a value created during the same render is fine: no caller sees it.

## [hooks] Rules of Hooks

- Call Hooks only at the top level of a component or custom Hook, before any early return. Never
  in a loop, condition or nested function. Checked by: `rules-of-hooks`.
- Call Hooks only from components and custom Hooks. Checked by: `rules-of-hooks`, which tells
  them apart by name.
- Use a component only in JSX, never call it as a function. Never pass a Hook around as a value.
  Review-only.
- Declare a component at module level, never inside another, which would recreate it on every
  render. Checked by: `static-components`.

## [strict-mode] StrictMode wraps the whole app

- Wrap the root in `<StrictMode>`, where the root is created. In development it renders twice and
  runs every Effect and ref callback through one extra setup and cleanup.
- Wrapping only part of the tree skips the extra Effect run on first mount: running child Effects
  twice without their parents cannot happen in production.
- Its checks run in development only and change nothing in the production build.
- An Effect or request that runs twice in development is StrictMode doing its job. The fix is a
  cleanup that undoes the setup. Never remove StrictMode, and never add a ref that skips the
  second run.

## [components] Components and Hooks

- Function components only. The one exception is an error boundary, which React can only write as
  a class: use a single one, or a library's. Review-only. A child's error is caught by an error
  boundary, not `try`/`catch`: checked by `error-boundaries`.
- A component name starts with a capital letter; React treats a lowercase tag as an HTML element.
  Review-only.
- A Hook name is `use` followed by a capital letter, and only a function that calls a Hook gets
  it. A function that calls none is a plain function: `getSorted`, not `useSorted`. Review-only.
- Props are an object type, declared with `type`: see `[house-style]` in
  `languages/typescript/standards/standards.md`. Children are `ReactNode`, or `ReactElement` where
  only elements are allowed.
- **`lazy` with named exports.** `lazy` loads an object whose `default` is the component. Map a
  named export to it: `lazy(() => import("./Page.tsx").then((m) => ({ default: m.Page })))`.

## [verify] Verify

- The app root renders inside `<StrictMode>`.
- In development, each screen runs with no console warning from React.
- No Effect in the diff that an event handler, a `key` or a value computed during render could
  replace.

## [sources] Sources

- react.dev/reference/rules: the Rules of React.
- react.dev/reference/react/StrictMode: what it checks, development only, wrap the root.
- react.dev/learn/keeping-components-pure: pure functions, local mutation, where side effects go.
- react.dev/learn/you-might-not-need-an-effect: compute during render, reset with `key`, subscribe
  with `useSyncExternalStore`.
- react.dev/learn/synchronizing-with-effects: the extra run in development, no ref to skip it.
- react.dev/learn/rendering-lists: stable keys, not the index.
- react.dev/learn/your-first-component and react.dev/learn/reusing-logic-with-custom-hooks:
  component and Hook naming.
- react.dev/reference/react/Component: functions over classes, and error boundaries.
- react.dev/learn/typescript: typing props and children.
- react.dev/reference/eslint-plugin-react-hooks and the plugin's README: the flat config and its
  rules. The jsx-a11y README: the `recommended` and `strict` flat configs.
- react.dev/reference/react/lazy: `load` resolves to an object whose `default` is the component.
