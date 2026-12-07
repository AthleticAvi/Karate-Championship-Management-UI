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

Nothing yet: no screen shows state so far.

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
