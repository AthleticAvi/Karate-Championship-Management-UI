# Gateways

The outbound gateway: everything that crosses from the UI to the backend.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts
- [backend-contract] Backend contract

## [purpose] Purpose

Talks to the backend and translates its shapes into business types, so nothing outside this
folder sees a backend type. It decides nothing: whether an operation is legal is the
backend's call, and what an answer means is business's (review-only).

## [owns] Owns

- `apiClient.ts`: `createApiClient`, the openapi-fetch client typed with the generated
  `paths`, and `basicAuthorization`, the HTTP Basic header value.
- `authorizedClient.ts`: `createAuthorizedClient`, a client whose requests carry the signed-in user's
  credentials.
- `account.ts`: `getAccount`, `GET /api/v1/me`.
- `kumiteGames.ts`: `getGame`, a game's public view, `openGameChanges`, its stream, and
  `getGameWithSettings`, the game with the write of its duration.
- `people.ts`: `listPeople`, `savePerson` and `deletePerson`, for athletes and referees alike.
- `accounts.ts`: `createAccount` and `deleteAccount`. The backend lists none.
- `bouts.ts`: `listBouts`, `createBout` and `recordAssignment`, on the backend's Kumite games.
- `pages.ts`: `readAllPages`, a paged list read whole.
- `backendFixture.ts`: a client whose backend gives the answers a test names, and what it was sent.
- `chosenGame.ts`: the channel between the windows: `listenForChosenGame` for the display and
  `createGameChooser` for the control window.
- `gameActions.ts`: `getScoredGame`, the scorekeeper's view of a game, and `recordAction`, every write
  of the scoring view.
- `storedSettings.ts`: `createStoredSettings`, the settings as `localStorage` keeps them, one JSON
  value under `settingsKey`, and the other windows' writes. It checks nothing: business does.
- `gameViewFixture.ts`: made-up public views and a stand-in `EventSource`, for tests.
- `apiSchema.ts`: the API types, generated from `api/openapi.yaml` by openapi-typescript.
  Never edit it by hand: `npm run api:generate` rewrites it.
- `api/openapi.yaml` at the repo root: a copy of the backend's own `api/openapi.yaml`, and
  `scripts/apiSpec.ts` with its shell `scripts/syncApiSpec.ts`, which compare and refresh it.

## [contract] Contract

- `createApiClient(options?)`: the app calls it with no options, so every path stays
  relative to the page's origin. A unit test passes `baseUrl` and `fetch`; an integration test
  passes nothing, and MSW answers in the browser.
- `createAuthorizedClient(caller, options?)`: reads the credentials as each request is sent, and
  calls `onRefused` on a 401 to the credentials still in use. A late 401 to an earlier session is
  ignored, and a request that brings its own `authorization` keeps it.
- `getAccount(client, credentials)`: resolves to `{ kind: "found", account }`, or to
  `{ kind: "unauthorized" }` on a 401. Any other answer, and a network failure, rejects; the
  message names the status and the `X-Correlation-ID` the backend logged it under.
- `getGame(client, gameId, signal)`: resolves to `{ kind: "found", game }`, or to
  `{ kind: "notFound" }` on a 404. Anything else rejects as above.
- The setup calls resolve to an outcome for each answer the user can act on, such as `inUse` for a
  409 to a delete. Anything else, and a network failure, rejects as above.
- `openGameChanges(gameId, listener)`: returns the function that closes the stream. It tells a
  connection the browser is opening again (`dropped`) from one it gave up on (`failed`).
- `listenForChosenGame(choose)`: returns the stop. The messages are `DisplayMessage`, on the
  `BroadcastChannel` named `displayChannelName`: the display posts `whichGame` when it opens, and
  the control window answers, and tells every later choice, with `showGame`.
- `recordAction(client, gameId, action, entryId, signal)`: resolves to `recorded` with the game and its
  warnings, `changed` with the game a 409 carries, `refused`, or `signedOut` on a 401. It rejects when
  the answer leaves open whether it was recorded; sent again with the same `entryId`, it applies once.
- Requires: for `getAccount`, the caller's `Credentials`. The control window keeps them in
  memory, never stored: see `[stack]` in `README.md`.

## [may-call] May call

Business types only, through `import type`, its own files, and the package `openapi-fetch`.
An integration test also the packages and support `[may-call]` in `src/app/README.md` names.
Live updates use the platform's `EventSource`, and the windows its `BroadcastChannel`: neither
needs a row, nor does `localStorage`. Checked by the
`allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

## [facts] Facts

- **Never hand-write an API type.** They come from the backend's spec. When the backend's
  spec changes: `BACKEND_DIR=<backend repo> npm run api:refresh` copies it and regenerates
  `apiSchema.ts`. Commit both.
- **`npm run api:check`, first in `npm run verify`:** fails when `apiSchema.ts` differs from
  what the copy generates. With `BACKEND_DIR` set it also fails when the copy differs from
  the backend's spec; without it, it says so and skips that comparison, as in CI.
- The spec copy and `apiSchema.ts` are compared byte for byte, so Prettier and ESLint leave
  them alone, and `.gitattributes` pins the copy to LF.
- **HTTP Basic in UTF-8.** The header is base64 of `username:password` encoded as UTF-8, the
  charset the backend decodes with, so Arabic credentials work.
- Header names are written in lower case, `authorization`: HTTP header names are
  case-insensitive, and the lint naming rule refuses a `PascalCase` key.

- **Changing one setting sends them all:** `PUT .../settings` takes the eleven a game may change,
  and no other field, with `expectedVersion`. The duration write is tied to the read that gave the
  others, so they go back as they were.
- **The offered and default durations come only with a game:** no endpoint gives configuration's.
  A created game has the default duration, and every game holds `durationsOfferedMs`. The list
  view holds neither, so the lists show no duration.
- **A list page holds 100 items at most,** and a larger `size` is cut to that without a word. About 120
  athletes need two pages: read a list through `readAllPages`.
- **Lists come in a fixed order:** games newest first, people by character code, which is not the
  alphabet's order in Arabic.
- **Creating is not idempotent,** since the backend names what it creates: after no answer, look at the
  list before trying again. An assignment carries an id of the client's and applies once.
- **Public, so read without credentials:** `GET /api/v1/kumite-games/{gameId}` and
  `GET /api/v1/kumite-games/{gameId}/changes`. The display uses nothing else. A public operation is
  one with no `security` in the spec copy; the others are the reads of `kumite-games`, `athletes`
  and `referees`, lists included. A game's `full-view` is not public.
- **A game is loaded with `cache: "no-store"`.** The backend lets a browser keep it, and a kept
  body holds an old clock with its old server time.
- **The browser reopens a stream that ended or lost its connection, but gives up on any answer that
  is not a 200 event stream.** `followGame` in business then connects again after a delay.
- **After a reconnect with nothing missed, `open` can come up to a heartbeat (20 s) late:** seen
  against the real backend, where the stream counted as open only once its first byte arrived. The
  window reads `interrupted` until then; any change ends the wait at once.
- **The Vite dev proxy hides a stopped backend:** the page's stream stayed open and silent. Check
  a reconnect with the page served by the backend.
- **The stream opens with the game as it stands,** naming its last action again, unless the browser
  sends that version as `Last-Event-ID`.

## [backend-contract] Backend contract

Built in backend milestone 5, "Frontend support and local installer" (#218 to #225, #237,
#238; merged 2026-12-04). The UI builds on it as it is.

- **Address:** `http://127.0.0.1:8787`. IPv4 only: use `127.0.0.1`, never `localhost`.
- **Client routes:** see `[facts]` in `src/app/README.md`.
- **Auth:** same origin, no CORS. The client sends HTTP Basic on every request; a 401
  never raises the browser's login prompt.
- **Who am I:** `GET /api/v1/me` returns username and role (Scorekeeper or Admin).
- **Live updates:** `GET /api/v1/kumite-games/{gameId}/changes`, public SSE. Each event is
  the public game view plus the last action (`kind`, `entryId`; none after a settings
  change). Event id = game version. Reconnect resends via `Last-Event-ID`. Heartbeat 20s,
  timeout 30 min.
- **A change is sent on the stream before its own write is answered,** so either can arrive first.
- **Client rules:** load over REST, then subscribe. Keep the highest version. Play each
  animation once, keyed by `entryId`.
- **Time up is not pushed.** It is derived on read. The display counts down from
  `mainClock.remainingMs` and `serverTime` and detects zero itself.
- **Ending:** `POST /api/v1/kumite-games/{gameId}/endings` does time up (if fighting),
  result and APPROVE in one write; Scorekeeper or Admin; needs `expectedVersion`. It pushes
  one event naming APPROVE only, so the winner animation keys off APPROVE, not time up or
  the result.
- **Absolute actions need `expectedVersion`.** A 409 carries `current`.
- **Pause:** never refused; out-of-range time is clamped with a warning. Per-game setting
  `kumite-game.rules.pause-delay-limit` (1s).
- **START during time up:** warning `START_AFTER_TIME_UP`, clock stays at 0.
- **Crash recovery (local):** a clock running at startup gets a PAUSE with
  `CLOCK_INTERRUPTED`, shown in the scorekeeper's full view only; the public view shows a
  paused clock. The scorekeeper confirms the time with SET_TIME.
- **An ending puts the clock at 0:00,** whatever was left: its first step is a TIME_UP while fighting.
- **An ending's `approvalId` tells whether it landed:** the approval is recorded last, with the rest or
  not at all. The other two ids follow from it, so a retry sends the same three.
- **A 409's `current` is not in the spec's schema,** only in its words, so `gameActions.ts` casts it. A
  409 without it is a refusal.
- **Voiding is an Admin's, with a reason,** in any status but `VOIDED`. So is reopening an approved
  game; a voided one is never reopened.
- **One `REOPEN` takes back the approval only:** the game is `DECIDED` with its result still standing,
  and every correction then carries a warning. A second one returns it to the status before the result,
  so `gameActions.ts` sends both as one reopening. They are two writes: if only the first lands, the
  bout is `DECIDED`, off the display's winner, and reopening again sends only the second.
- **Reopening keeps the clock where the ending put it,** 0:00 after a fight. `SET_TIME` then returns the
  bout to `FIGHTING`. A walkover before the start returns to `NOT_STARTED` with its full time.
- **A clock stopped by recovery is marked in the full view only,** and can be pushed after the window
  loaded, so the control window reads the full view again after each clock action.
- **Every authorised request costs about 75 ms,** the password check; a write about 110 ms (measured
  2026-12-22 on the development machine).
- **Not pushed:** renaming an athlete or referee.
