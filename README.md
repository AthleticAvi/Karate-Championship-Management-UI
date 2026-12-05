# Karate Championship Management UI

The web UI for a WKF Kumite bout system: a control window for the scorekeeper or admin and a
display window for the audience. It builds into static files that the Spring Boot backend
serves. Facts a layer owns live in its README under `src/`; the sections below hold the rest.

## Index

- [mission] Mission
- [stack] Stack
- [scope] Scope
- [texts] Texts
- [animations] Animations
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
2026-12-04; the app was scaffolded in issue #1; the UI libraries were decided on 2026-12-05.

**Requirements (2026-11-30).**

- Lightweight, runs on Windows
- Full control over styling: colors, texts, animations
- Two windows: control and display
- Talks to the Spring Boot backend on the same machine
- Arabic

**UI.** React, chosen for its libraries. Built ahead of time into static files and served
by Spring Boot from the same address as the API, so no CORS. Not SSR. No desktop framework:
Edge is the browser.

**UI libraries (2026-12-05).**

- **Styling: CSS Modules and CSS custom properties.** No utility framework. The owner's reason:
  "It is portable and reusable and I can make my own custom configurable library for later
  projects." Design tokens (colors, spacing, type, motion) are CSS variables, defined once,
  the base of a portable design system; components consume them through CSS Modules.
  Right-to-left through logical properties (`margin-inline-start`, `inset-inline-end`).
- **Animation:** CSS keyframes for simple feedback; Motion for event overlays that enter and
  leave. See `[animations]`.
- **Sound:** the Web Audio API, no library.
- **i18n:** i18next with react-i18next: English and Arabic. See `[texts]`.
- **Fonts:** Noto Sans Arabic for Arabic (verified: every digit the same width, Western and
  Arabic-Indic, so the timer does not jitter) and Noto Sans for Latin text. Self-hosted via
  Fontsource, offline.

**The scaffold (issue #1).**

- Vite, React, TypeScript, and React Router in declarative mode. Only the dependencies an issue
  approves are installed, at exact versions, with a lock file. Node 24 or later.
- TypeScript strict, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax` and `erasableSyntaxOnly`. `tsc -b` checks `src/` and `vite.config.ts`.
- Routes: `/control` and `/display`, with `/` redirecting to `/control`: see `src/app/README.md`.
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
  that only rises; components (`.tsx`) are left to the integration suite.
- `scripts/commitMessage.ts` ports the backend's commit message check; keep the two in step.

**The layers (issue #3).**

- `src/` is split into `app`, `screens`, `gateways`, `business` and `data`, each with a README
  whose `[may-call]` row `.dependency-cruiser.js` enforces: `npm run arch`, part of the gate.
- The API types are generated from `api/openapi.yaml`, a copy of the backend's spec, by
  openapi-typescript; calls go through openapi-fetch. See `src/gateways/README.md`.

**The styling (issue #9).**

- A generic design system in `src/design-system/`: base values and roles as CSS custom
  properties, and the two fonts. The app's theme, `src/app/theme.css`, maps the app's names onto
  it; components use those names through CSS Modules. Values arrive with the design hand-off.
- CSS Modules are Vite's own, with `localsConvention: "camelCaseOnly"`: kebab-case classes in
  CSS, camelCase properties on the default import.
- Fonts: the Fontsource variable packages, `wght` axis (100 to 900). Every subset is emitted to
  `dist/assets/`; the browser fetches only those the page uses. Noto Sans Arabic draws both
  Western and Eastern Arabic digits: its latin subset holds 0-9.
- Motion: `LazyMotion` with `strict` at the composition root, the `domAnimation` features in a
  chunk of their own, `m` components only. A lint rule refuses the eager `motion` component.
- No CSS linter yet (approval pending), so logical properties, raw values only in `base.css`,
  and the naming pattern are review-only.

**The texts (issue #10).**

- i18next with react-i18next, started in `src/app/` before the first render. The texts are
  TypeScript modules bundled with the build, one per language, empty until the design hand-off.
- Arabic is the default and the fallback; English is switched to at runtime. `<html lang dir>`
  starts as Arabic, right to left, in `index.html` and follows the language from then on.
- Keys are typed from the Arabic texts: see `src/app/README.md`.
- No lint rule for literal labels yet (approval pending), so "every label from the translation
  files" is review-only.

**The test suites (issue #4).**

- Three suites, picked by suffix. Unit: `*.test.ts`, Vitest in Node. Integration:
  `*.int.test.ts(x)` in `src/`, Vitest browser mode in Edge, Testing Library to render, MSW at
  the network boundary. End to end: `e2e/*.e2e.ts`, Playwright Test in Edge against the real
  backend.
- `npm run verify` runs the unit suite; `npm run verify:all` runs every suite. CI runs the unit
  and integration suites. The end-to-end suite is local only: CI cannot reach the backend.
- The end-to-end suite builds the UI and starts the backend from `BACKEND_DIR` with the `local`
  profile, on a fresh database with a generated Admin, so it never touches anyone's data. It
  needs MongoDB as replica set `rs0` on `127.0.0.1:27027`. Each run leaves its database,
  `ui-e2e-<id>`, behind: nothing here drops it.
- Shared integration support lives in `src/app/testing/`: see `src/app/README.md`.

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

## [texts] Texts

The UI languages and the wording of labels, messages and errors.

- **Arabic is supported.** (2026-11-30)
- **Languages: English and Arabic.** Go-live is in Arabic: Arabic is the default, English
  switchable. (2026-12-05)
- **Library: i18next with react-i18next.** Plurals (Arabic has six forms) and switching `dir`
  at runtime. Every label comes from the translation files, none hard-coded. (2026-12-05)
- **Digits are a setting:** Western (0-9) by default on the scoreboard, Eastern Arabic (٠-٩)
  available, through `Intl.NumberFormat` (`ar-u-nu-latn`, `ar-u-nu-arab`). (2026-12-05)

## [animations] Animations

Motion and feedback: when something moves, flashes or sounds, and why.

- **Simple feedback in CSS keyframes:** score flash, clock pulse, foul shake. Animate only
  `transform` and `opacity`. (2026-12-05)
- **Event overlays in Motion** (`AnimatePresence`): point, foul, Hajime, Yame, entering and
  leaving. Loaded lazily where possible. (2026-12-05)
- **Winner animation built with Motion** for 2026-12-26, no extra dependency. A designed Lottie
  animation stays an option later. (2026-12-05)
- **Sound through the Web Audio API**, no library, played from the control window after the
  scorekeeper's first click (browsers block sound before one). (2026-12-05)
- Under right-to-left, horizontal motion flips direction. (2026-12-05)

## [open] Open questions

- Which screens inside the control window: scorekeeping, admin setup?
- One mat or several?
- The language: does the display window follow the control window's, and does the choice
  survive a reload? Today each window starts in Arabic on its own.
- What is out of scope for 2026-12-26?
- Design values (colors, typography scale, layout, animation specifics) and the label texts
  are being decided outside the repo and stay open until the owner hands them over. Until
  then, build nothing that depends on them.
