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
- `game.ts`: `Game`, a Kumite game's public view, `GameChange`, `GameAction` and `GameLookup`.
- `liveGame.ts`: `LiveGame`, what a window knows of the game it follows, and `applyEvent`, the
  reducer that decides what each answer does to it. `hasGap` tells a missed change.
- `mainClock.ts`: `readMainClock`, the time left at a moment, `needsTimeUpRead`,
  `toMinutesAndSeconds` and `isNearEnd`.
- `scoreboard.ts`: what the scoreboard says beyond the numbers: `boutState`, `standing` and
  `penaltySteps`.
- `settings.ts`: `Settings`, what the app changes at run time, their options, bounds and
  defaults, and `readSettings`, which makes settings of a stored value.
- `followGame.ts`: `followGame`, when to load, subscribe, reload and connect again, through the
  ports it is given.
- `gameFixture.ts`: made-up games for tests in any layer that may import business.

## [contract] Contract

- Offers: types and pure functions. A gateway may import business types only; screens and
  data may import anything here.
- Requires: nothing.

## [may-call] May call

Nothing but its own files. A unit test, `*.test.ts`, may import `vitest`; an
integration test also the packages and support `[may-call]` in `src/app/README.md` names.
Checked by the `allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

## [facts] Facts

- **A stored setting is untrusted:** `readSettings` checks each field on its own, so one bad field
  takes its default and keeps the others.
- `Role` spells the backend's values, `SCOREKEEPER` and `ADMIN`. The gateway assigns the
  backend's value to it, so a role the backend adds fails the type check until it is handled
  here.
- **The highest version wins; at the same version, the later server time.** A reload can read the
  same version differently: time up derived, an athlete renamed.
- **`latestAction` is what an animation keys off,** by `entryId`. An entry is raised once, and what
  was on record at the first load never is. A reload marks nothing as seen, so an action whose
  change arrives after the reload that already holds it is still raised, an older one included.
  A change older than another change is dropped with its action.
- **A gap applies the change at once and reloads.** Each change carries the whole game, so nothing
  waits for the reload. The actions missed in between are not raised.
- **The clock counts from the answer's arrival** on the monotonic clock. Each answer sets the
  offset from server time anew, so the offset cancels out and is not stored.
- **Time up is `isTimeUp`, zero on the clock, not the status.** At zero the held game still reads
  `FIGHTING`, so it is read again for the backend's status and suggested result.
- **A result is announced once the game is `APPROVED`.** At `DECIDED` the officials can still
  change it, so `boutState` and `standing` say nothing.
- **`connection`** is `connecting`, `live`, `interrupted` (connecting again by itself, the game
  held may be old) or `notFound` (it stopped).
- `Game` holds the fields the screens planned so far need. Add one here and in `toGame` of
  `src/gateways/kumiteGames.ts` when a screen needs it.
