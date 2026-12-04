# React standards

Applies when: writing or reviewing a React component or Hook; StrictMode; an effect or request running twice in development; side effects in render; useEffect; resetting state; subscribing to an outside store; an error boundary; list keys; naming a component or Hook; typing props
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

- **Review-only:** every rule in this file, until a linter for the Rules of React owns them. When
  one does, name it here.
- StrictMode is a development aid, not a check: it exposes an impure render or a missing cleanup
  only on the screens someone opens. See `[strict-mode]`.

## [framework-first] Framework first

- Before writing a component or Hook, look for one in React and in the installed libraries. A
  library component that already does the job is used, not rewritten with an Effect.
- A side effect belongs in an event handler. An Effect is the last resort, for synchronising with
  something outside React when no event causes the change.

| Need | Use this | Never hand-roll |
|---|---|---|
| A value computed from props or state | compute it during render | a copy in state, kept in sync by an Effect |
| Reset a subtree's state when an input changes | a different `key` on it | an Effect that sets state back |
| Read an outside store that changes | `useSyncExternalStore` | an Effect that subscribes and copies into state |
| Identify list items | a stable `key` from the data | the array index, when items move, insert or delete |

## [pure] Components and Hooks are pure

The Rules of React, the framework form of `[functional]` in `design/principles.md`.

- The same props, state and context give the same output. Render reads no clock, random value or
  global that can change.
- No side effect during render: no request, subscription, timer or write outside the component.
- Props, state, Hook arguments and Hook results are immutable: never change them, build a new
  value. A value passed to JSX is never changed afterwards.
- Changing a value created during the same render is fine: no caller sees it.

## [hooks] Rules of Hooks

- Call Hooks only at the top level of a component or custom Hook, before any early return. Never
  in a loop, condition or nested function.
- Call Hooks only from components and custom Hooks.
- Use a component only in JSX, never call it as a function. Never pass a Hook around as a value.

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
  a class: use a single one, or a library's.
- A component name starts with a capital letter; React treats a lowercase tag as an HTML element.
- A Hook name is `use` followed by a capital letter, and only a function that calls a Hook gets
  it. A function that calls none is a plain function: `getSorted`, not `useSorted`.
- Props are an object type, declared with `type` or `interface`. Children are `ReactNode`, or
  `ReactElement` where only elements are allowed.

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
