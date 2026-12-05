# Karate Championship Management UI

The web UI for a WKF Kumite bout system: a control window for the scorekeeper or admin and a
display window for the audience. It builds into static files that the Spring Boot backend
serves. Only the app shell exists so far: until domains arrive, the project's facts live in the
sections below.

## Index

- [mission] Mission
- [stack] Stack
- [backend-contract] Backend contract
- [scope] Scope
- [open] Open questions

## [mission] Mission

**Why.** A karate association of around 120 students runs every championship on pen and
paper. When helpers are short, new people learn the system on the spot, and one person has
to keep track of everything and make sure the process runs correctly.

**What it solves.**

1. **The bout:** point logging, fouls, the timer, and the WKF Kumite rules applied
   correctly. Built first, because it is the complex part.
2. **The championship as a whole:** creating and running it, built on top of the bout.
   Kumite is a subset of the championship.

**Who uses it.** The association, at its championships. Roles: admin, scorekeeper, referee,
and the athletes they record.

**The first real test.** The championship on 2026-12-26. The Kumite UI must be running on
the target laptop by then. The championship logic is built in parallel and is in only if it
makes the date.

## [stack] Stack

Decided at the architecture level on 2026-12-01; the backend contract was built on
2026-12-04; the app was scaffolded in issue #1. Styling, animation, i18n and font libraries are
open.

**Requirements (2026-11-30).**

- Lightweight, runs on Windows
- Full control over styling: colors, texts, animations
- Two windows: control and display
- Talks to the Spring Boot backend on the same machine
- Arabic

**UI.** React, chosen for its libraries. Built ahead of time into static files and served
by Spring Boot from the same address as the API, so no CORS. Not SSR. No desktop framework:
Edge is the browser.

**The scaffold (issue #1).**

- Vite, React, TypeScript, and React Router in declarative mode. Only the dependencies an issue
  approves are installed, at exact versions, with a lock file. Node 24 or later.
- TypeScript strict, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax` and `erasableSyntaxOnly`. `tsc -b` checks `src/` and `vite.config.ts`.
- Routes: `/control` and `/display`. `/` redirects to `/control` in the client. No other route:
  the backend denies any path it does not list.
- Dev: the Vite server on `127.0.0.1:5173`, failing if the port is taken. It proxies `/api` to
  `BACKEND_URL` from `.env.local`, default `http://127.0.0.1:8787`.
- The client has no settings: same origin, relative paths. `npm run build` writes `dist/`, with
  `assets/`; the backend serves it from `UI_LOCATION=file:<absolute path to dist>/`.

**The gate (issue #2).**

- `npm run verify` is the gate, and CI runs its parts as separate jobs plus a commit message
  check and an audit; `CI passed` is the one check to require. Node 24.2 or later.
- TypeScript 7 is installed as the alias `typescript7` and run by its path; `typescript` is the
  TypeScript 6 API package typescript-eslint needs. ESLint 10, with an npm override for
  `eslint-plugin-jsx-a11y`, whose peer range stops at ESLint 9.
- Unit tests are Vitest in Node, `*.test.ts`. Coverage measures `.ts` files only, with a floor
  that only rises; components (`.tsx`) are left to the end-to-end tests of issue #4.
- `scripts/commitMessage.ts` ports the backend's commit message check; keep the two in step.

**Repos stay separate.** This repo builds the static files and stays as lightweight as
possible. They are combined with the backend only at packaging.

**Packaging lives in the backend repo.** The launcher and the installer are backend work.

- One Windows installer (Inno Setup 7, per user, no admin) bundles a Java runtime, the
  Spring Boot executable jar, MongoDB and this repo's build. Nothing else to install on the
  target machine; no Docker. The uninstaller asks whether to delete data.
- A launcher behind a desktop shortcut starts MongoDB, then Spring Boot, waits until it is
  healthy, and opens two Edge windows in app mode: control and display. On first run it
  prompts for the first Admin and passes `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
- The UI files live in a folder beside the jar: `UI_LOCATION`, default `file:ui/`, relative
  to the working directory. A startup warning fires if it is missing or has no `index.html`.
- A `local` backend profile: `127.0.0.1:8787`, MongoDB at
  `mongodb://127.0.0.1:27027/?replicaSet=rs0`.
- Fallback: set up Java and MongoDB by hand on the target laptop.

**Data flow.**

- Commands go up over REST: start, point, foul, pause, end.
- A window loads the current state over REST when it opens or reconnects.
- Changes come down over SSE to both windows, each with a sequence number, so a missed
  change is detected and the state reloaded.
- The backend owns the truth. React holds what the screen shows.
- Clock ownership: PAUSE records the time on the scorekeeper's screen, bounded by the server
  (clamped with a warning, never refused), because of delay. The server derives time up
  when a running clock passes zero.
- The clock: the server sends remaining time plus a server timestamp; the display computes
  the seconds locally each frame. No ticking from the server, no drift.

**Ruled out.**

- Tauri: chosen first, then dropped. Its value was desktop packaging; Spring serving the UI
  gives one deployable that matches the hosted future, with no Rust.
- Electron: about 85 MB for the same app, no gain.
- .NET MAUI Blazor Hybrid: the web version needs an ASP.NET host or WebAssembly; MSIX
  signing work.
- Flutter: multi-window is not on the stable release.
- Compose Multiplatform: web in beta, Arabic issues reported.
- PWA: no reliable window placement.

## [backend-contract] Backend contract

Built in backend milestone 5, "Frontend support and local installer" (#218 to #225, #237,
#238; merged 2026-12-04). The UI builds on it as it is.

- **Address:** `http://127.0.0.1:8787`. IPv4 only: use `127.0.0.1`, never `localhost`.
- **Client routes:** `/control` and `/display` forward to `index.html`. Public static:
  `/`, `/index.html`, `/assets/**`, `/favicon.ico`, `/favicon.svg`, `/fonts/**`. Anything
  else is denied: **a new client route needs a backend security row.**
- **Auth:** same origin, no CORS. The client sends HTTP Basic on every request; a 401
  never raises the browser's login prompt.
- **Who am I:** `GET /api/v1/me` returns username and role (Scorekeeper or Admin).
- **Live updates:** `GET /api/v1/kumite-games/{gameId}/changes`, public SSE. Each event is
  the public game view plus the last action (`kind`, `entryId`; none after a settings
  change). Event id = game version. Reconnect resends via `Last-Event-ID`. Heartbeat 20s,
  timeout 30 min.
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
- **Not pushed:** renaming an athlete or referee.

## [scope] Scope

What the Kumite UI covers for 2026-12-26.

- **Roles using the UI:** scorekeeper and admin.
- **Two windows:** one control, one display.
- **One machine:** the UI and the backend run on the same Windows computer.
- **The target machine:** a Windows 11 laptop.
- **Delivered as an installer**, with a hand setup on that laptop as the fallback.
- **Placing the display:** both windows open on the laptop; the user moves the display
  window to the projector and keeps the control window on the laptop.
- **The control window opens the display window** and tells it which game to show.
- **The display shows** the running match timer and animates a point scored, a foul, match
  start, pause, resume, match end, and the winner.
- **Later, not for 2026-12-26:** the backend hosted, and the same UI opened from a link on
  phones and desktops.

## [open] Open questions

- Which screens inside the control window: scorekeeping, admin setup?
- One mat or several?
- What is out of scope for 2026-12-26?
- Styling, animation, i18n and font libraries.
- Design, colors, texts and animations are being decided outside the repo and will arrive
  later. Until then, build nothing that depends on them.
