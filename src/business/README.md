# Business

The rules, the decisions and the domain vocabulary, in plain TypeScript.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts

## [purpose] Purpose

Holds every rule and decision, and the types the other layers speak in. No React, no
transport, no storage: it runs and is tested in Node with nothing else.

## [owns] Owns

- `account.ts`: who the caller is. `Role`, `Account`, `Credentials`, and `AccountLookup`,
  the answer to "who am I": the account found, or the credentials refused.
- `session.ts`: whether someone is signed in to the control window, how a sign-in ended, and
  `controlViews`, the views a role may open.

## [contract] Contract

- Offers: types and pure functions. A gateway may import business types only; screens and
  data may import anything here.
- Requires: nothing.

## [may-call] May call

Nothing but its own files. A unit test, `*.test.ts`, may import `vitest`; an
integration test also the packages and support `[may-call]` in `src/app/README.md` names.
Checked by the `allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

## [facts] Facts

- `Role` spells the backend's values, `SCOREKEEPER` and `ADMIN`. The gateway assigns the
  backend's value to it, so a role the backend adds fails the type check until it is handled
  here.
