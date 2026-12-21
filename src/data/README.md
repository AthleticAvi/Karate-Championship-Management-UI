# Data

What the screens show, held outside React.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts

## [purpose] Purpose

Stores and serves the state a screen renders. It holds no rule: what a change means is
decided in business (review-only).

## [owns] Owns

- `sessionStore.ts`: who is signed in to the control window, and their credentials.
- `store.ts`: `createStore`, the subscribe and snapshot shape every store here has.
- `liveGameStore.ts`: the live game, changed only by dispatching a `LiveGameEvent`.
- `mainClockStore.ts`: the main clock, read again each frame while it runs. Paused or at zero, it
  asks for no frame.

## [contract] Contract

- Offers: a store with `subscribe(listener)`, which returns the unsubscribe function, and
  `getSnapshot()`, which returns the same immutable value until the store changes. A screen
  reads it with `useSyncExternalStore`: see `[state]` in
  `context/workflow/web-frameworks/react/design/layers.md`.
- Requires: business types.

## [may-call] May call

`business` and its own files. A unit test, `*.test.ts`, may import `vitest`; an
integration test also the packages and support `[may-call]` in `src/app/README.md` names.
Checked by the `allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

## [facts] Facts

- The backend owns the truth; a store holds only what the screen shows: `[stack]` in
  `README.md`, data flow.
- **The credentials live in `sessionStore.ts` only,** in memory, behind `getCredentials` and never in
  the snapshot a screen reads. Keeping them elsewhere is a change to that file. See `[stack]` in
  `README.md`.
- **The clock store changes every frame while the clock runs,** so read it in the smallest
  component that shows the time, not in a window's root.
- **A hidden window gets no frames,** so its clock stands still until it shows again, and is right
  from its first frame.
