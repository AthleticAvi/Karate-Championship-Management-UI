# React layers and state

Applies when: placing code in a React app, where a request or a store goes, a component calling the backend, a component importing an HTTP client, wiring a gateway to a store, useSyncExternalStore, an external store, getSnapshot should be cached, an infinite render loop from a store, fetching data in an Effect, a request on a button click, a live-update connection in a component
Status: enforced
Builds on: `design/layers.md`, `web-frameworks/react/standards/standards.md`

## Index

- [mapping] Mapping the responsibilities
- [state] Where state lives
- [effects] Where each request goes
- [verify] Verify
- [sources] Sources

## [mapping] Mapping the responsibilities

| Responsibility | React form |
|---|---|
| Composition root | The entry point and the root component with the router: creates the outbound gateways and the stores, and hands each screen what it needs |
| Inbound gateway | The screen components and their Hooks: render, and turn the user's events into calls |
| Outbound gateway | Plain modules: the HTTP client, a live-update connection |
| Business | Plain modules: types and pure functions |
| Data | Plain modules: an external store with `subscribe` and `getSnapshot` |

- Business, data and outbound gateways import no React and hold no JSX, so they run and are
  tested without a DOM. Checked by: the architecture test, which names the React packages only
  in the inbound gateway's and the composition root's rows, and refuses `.tsx` files elsewhere:
  see `[jsx]` in `languages/typescript/tooling/dependency-cruiser.md`.
- A component never imports an outbound gateway. Checked by: the architecture test. The
  composition root passes in the calls a screen makes, as props or context, typed with business
  types. Review-only.
- **The composition root does the wiring.** A gateway and a store may not import each other, so
  the root connects them: it hands the gateway a function that updates the store, or hands the
  screen a function that calls the gateway and then updates the store. Review-only.
- A custom Hook that reads a store belongs to the inbound gateway, next to the components that
  use it: the store module has no React to put it in. Review-only.

## [state] Where state lives

- **Built-in state first.** State only the interface needs, such as an open menu or a field
  being typed into, stays in `useState` or `useReducer`: React recommends built-in state where
  it can do the job. Review-only.
- **An external store when the layers put state in data,** such as the server's view and its
  live updates, so it is tested without React. Components read it with
  `useSyncExternalStore`: see the `[framework-first]` table in the React standards.
- **A store:**
  - `subscribe(listener)` adds the listener and returns the function that removes it.
  - `getSnapshot()` returns the same value, by `Object.is`, until the store changes, and a new
    immutable value when it does.
  - Checked by: the store's unit test, which shows the same value from two calls with no change
    between them, and a new value after a change.
- **A stable `subscribe`.** Pass the store's own function, or one declared outside the
  component. A new function each render makes React subscribe again every render; when it must
  depend on props, wrap it in `useCallback`. Review-only.
- **"The result of getSnapshot should be cached"**, or an endless render loop: `getSnapshot`
  builds a new object on each call. Return the stored snapshot itself.
- Do not suspend on a store value, by `use` with a promise or a lazy component chosen from it:
  a store change cannot be a non-blocking Transition, so it shows the nearest Suspense fallback.
  Review-only.

## [effects] Where each request goes

The Effect rules themselves are in `[framework-first]` and `[strict-mode]` of the React
standards.

| Request | Goes in |
|---|---|
| A command the user causes: a save, a delete, a submit | The event handler. Never an Effect: an Effect runs again on remount, and the command runs twice |
| Loading what a screen shows because it is on screen | An Effect whose cleanup ignores a stale answer, or a router or cache that loads data. With an external store, the answer goes into the store |
| A connection open while a screen is shown, such as a live-update stream | An Effect whose cleanup closes it, through open and close functions the composition root passed in |
| Work once per app load | The entry point, before rendering, not an Effect in a component |

All review-only, except calling `setState` synchronously in an Effect: `set-state-in-effect`
refuses it.

## [verify] Verify

- The architecture test passes, and fails on a business, data or outbound gateway module that
  imports React or holds JSX.
- Each store's unit test shows `getSnapshot` stable with no change, and new after one.
- No component subscribes to a store in an Effect, and no command runs in an Effect.

## [sources] Sources

- react.dev/reference/react/useSyncExternalStore: prefer built-in state, `subscribe` and
  `getSnapshot`, the cached immutable snapshot, `subscribe` outside the component or in
  `useCallback`, the Transition and Suspense caveats, the "should be cached" error, the custom
  Hook.
- react.dev/learn/you-might-not-need-an-effect: subscribe with `useSyncExternalStore`, fetching
  with a cleanup against race conditions, a request caused by an interaction goes in the event
  handler, initialising the app once at the entry point.
- react.dev/learn/synchronizing-with-effects: Effects synchronise with outside systems, cleanup
  for a connection, data fetching options, "Not an Effect: Buying a product".
