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
  the answer to "who am I": the account found, or the credentials refused. Also a new account:
  what its username and password must be, and how creating or deleting one ended.
- `person.ts`: an athlete or referee as registered: what a name and a weight must be, how a name is
  found and compared, and how saving or deleting one ended.
- `bout.ts`: a bout as it is set up: who fights and officiates, which bouts are in progress, waiting
  or finished, and the changes that turn one set of assignments into another.
- `session.ts`: whether someone is signed in to the control window, how a sign-in ended, and
  `controlViews`, the views a role may open.
- `game.ts`: `Game`, a Kumite game's public view, `GameChange`, `GameAction` and `GameLookup`.
- `liveGame.ts`: `LiveGame`, what a window knows of the game it follows, and `applyEvent`, the
  reducer that decides what each answer does to it. `hasGap` tells a missed change.
- `mainClock.ts`: `readMainClock`, the time left at a moment, `needsTimeUpRead`,
  `toMinutesAndSeconds` and `isNearEnd`.
- `scoreboard.ts`: what the scoreboard says beyond the numbers: `boutState`, `standing` and
  `penaltySteps`.
- `cues.ts`: `Cues`, what the display points out and for how long: `followCues` turns a change of the
  live game into cues, `settleCues` moves them on with time, `nextCueChangeMs` says when.
- `settings.ts`: `Settings`, what the app changes at run time, their options, bounds and
  defaults, `readSettings`, which makes settings of a stored value, and `displayTheme`, the one theme
  the audience sees.
- `followGame.ts`: `followGame`, when to load, subscribe, reload and connect again, through the
  ports it is given.
- `boutAction.ts`: `Press`, what a button or key asks for, and `decide`, the `BoutAction` it comes to
  on the game as it stands, or why nothing is sent.
- `boutLog.ts`: the entries that can be cancelled, which one an undo takes, of the bout or of one side, and the penalty ladder's
  next and highest step.
- `keyMap.ts`: the keyboard map, both ways: the press of a key and the key of a press.
- `ending.ts`: the choice of a result, starting from the backend's suggestion.
- `recordActions.ts`: `recordActions`, which records presses one at a time through the ports it is
  given.
- `desk.ts`: what became of each press, and `deskMessages`, what the scorekeeper is told, in order.
  Also `nextClockPress`, whether the clock's button is a start or a stop, and `isClockInterrupted`,
  whether the time is still the backend's guess.
- `typedNumber.ts`: Arabic digits as typed, in Western form.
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
- **A cue is what the display animates,** raised from `latestAction` once, and dropped as soon as its
  entry is cancelled. Losing one loses no fact: the board shows the game itself.
- **`START` that leaves the clock stopped is no Hajime** (a start at time up), and `RESTART` is not a
  start: it puts the time back and leaves the clock stopped.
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
- **A bout's length is set only before it starts,** as its athletes and panel are, though the
  backend refuses it only once a game is final.
- **A bout is the backend's Kumite game.** Setting one up says `Bout`, what happens on it says `Game`,
  and a bout's `id` is the game's.
- **In progress is started and not yet approved:** `FIGHTING`, `TIME_UP` or `DECIDED`. While any bout
  is, setup is locked. A bout nobody finishes therefore keeps it locked until it is approved or voided.
- **Names are compared as they are typed in a hurry:** hamza, vowel marks, ة and ه, ى and ي, and
  spaces make no difference, so `comparableName` is for finding only, never for showing or storing.
  The backend's own `name` filter compares the letters as they are, so it is not used.
- **The backend refuses one athlete on both sides, even between two requests,** so
  `assignmentChanges` orders the changes, and two athletes of a bout cannot trade sides.
- `Game` holds the fields the screens planned so far need. Add one here and in `toGame` of
  `src/gateways/kumiteGames.ts` when a screen needs it.
- **Presses are recorded in order, each on the game the one before left,** so an undo right after a
  score takes that score. Two quick clock presses on a stopped clock are a start and a stop.
- **A clock press is a start or a stop from the moment it is made,** never a toggle worked out later.
  `nextClockPress` decides it for the button and the press alike: a start only when the clock is seen
  standing still with no unseen clock press waiting, else a stop. Adding what waits to what is shown
  counts a start twice, because the stream can show it before its answer comes: `entryIds` tells.
- **A press just after the clock was seen to stop is no start,** for half a second (`reactionMs`),
  whoever stopped it: nobody has seen it stand still and meant a start yet. Nor is one just after a
  clock press failed, or a stop was recorded that no change on screen showed.
- **A stop outlives an unanswered press before it,** with 6 s of its own: that press may have been a
  start that landed, and the backend takes a stop on a stopped clock and only records it.
- **A start given up on can still land after a stop,** up to `lateLandingMs` later. The clock then runs
  and `deskMessages` says so first. Only the backend could prevent it.
- **What the scorekeeper is told, in this order** (`deskMessages`). All that applies is told, so none
  hides another:
  1. A late start was recorded and the clock runs.
  2. The backend stopped with the clock running: the time may be wrong.
  3. Why the last press was not taken, or the backend's remark on it.
  4. What failed: no answer yet, not recorded, not recorded and not to be repeated, the bout had
     changed, refused.
  5. That a result is suggested while the clock runs, which someone must stop.
  6. With nothing of the above but the last press: the result suggested once the clock stands still, before a bout has
     one, except just after a reopening, whose message says what to do first.
  7. That the last press was recorded, only when there is nothing else to tell.
- **After the backend stopped with the clock running, the time comes first.** Its restart puts the
  clock back to the entry recorded last. Until a `SET_TIME`, the same time included, no start and no
  `ADD_TIME` is sent (`timeUnconfirmed`); a stop always is. A late `START` does not make the time right either.
- **A clock press that such an interruption overtook is never to be done again** (`isTimeFirst`), even
  once the time is set: it is still named as not recorded, until it is hidden.
- **Yame is a stop with a start before it:** a stop sent in doubt is recorded but stops nothing. After
  time added to a clock that ran out, only the game before tells that it stood.
- **`ADD_TIME` leaves the clock as it is, running or not,** and takes a bout at time up back to
  `FIGHTING`. For a second past zero the backend still has the clock running, so time added then runs
  at once: until it is seen (`mayRunAgain`), a press on the clock at zero is a stop, and is sent.
- **A press behind added time counts it** (`withTimeAdded`) once the game holds it: without it a start
  after time up would be blocked, and a stop would carry a time the backend finds wrong.
- **A stop goes before added time that still waits to be sent:** the time left comes out the same. Behind
  a request already on its way it waits its turn, as behind any press.
- **One id per press, however often it is sent,** and nothing is sent later than 6 s after its press: a
  late start would run the clock when nobody expects it. With no answer by then it is `unanswered`, and
  what waited behind it is `notSent`.
- **An unanswered press is told as not recorded only from a read 10 s later,** the backend's limit on
  one datastore operation: until then the write can still land, and recording it again would count
  twice. `entryIds` of that read tells.
- **The same press again after a second without an answer is not repeated:** by then it is impatience.
  An undo of the bout and one of a side count as the same: they may mean the same entry.
  A clock press while a start waits is no repeat, but a stop.
- **A start at zero is not sent.** The backend warns only from the time shown tolerance (1 s) after
  zero; sooner it records a start that runs nothing.
- **The desk refuses only what has nothing to send or is certain to be refused.** Everything else goes
  to the backend, whose warnings are shown.
