# Karate Championship Management UI

The web UI for a WKF Kumite bout system: a control window for the scorekeeper or admin and a
display window for the audience. It builds into static files that the Spring Boot backend
serves. Facts a layer owns live in its README under `src/`; the sections below hold the rest.

## Index

- [mission] Mission
- [stack] Stack
- [scope] Scope
- [design] Design
- [colors] Colors
- [tokens] Tokens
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

**The first real test.** The championship on 2027-01-02 (planned for 2026-12-26 until
2026-12-21). It is the pilot run: its lessons go into the championship after it. The Kumite UI
must be running on the target laptop by then. The championship logic is built in parallel and is
in only if it makes the date.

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
- **Fonts:** see `[design]`.

**The scaffold (issue #1).**

- Vite, React, TypeScript, and React Router in declarative mode. Only the dependencies an issue
  approves are installed, at exact versions, with a lock file. Node 24.2 or later.
- TypeScript strict, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax` and `erasableSyntaxOnly`. `tsc -b` checks `src/` and `vite.config.ts`.
- Routes: `/control` and `/display`, with `/` redirecting to `/control`: see `src/app/README.md`.
- Dev: the Vite server on `127.0.0.1:5173`, failing if the port is taken. It proxies `/api` to
  `BACKEND_URL` from `.env.local`, default `http://127.0.0.1:8787`.
- The client has no settings: same origin, relative paths. `npm run build` writes `dist/`, with
  `assets/`; the backend serves it from `UI_LOCATION=file:<absolute path to dist>/`.

**The gate (issue #2).**

- `npm run verify` is the gate, and CI runs its parts as separate jobs plus a commit message
  check and an audit; `CI passed` is the one check to require. The audit is not part of it: it
  runs and reports, and blocks no merge. Node 24.2 or later.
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

- A generic design system in `src/design-system/`: base values as CSS custom properties, the
  roles they fill, and the two fonts. `src/app/theme.css` maps the app's names onto it, and a file in
  `src/app/themes/` is one theme; components use the names through CSS Modules. The values are in
  `[tokens]`.
- CSS Modules are Vite's own, with `localsConvention: "camelCaseOnly"`: kebab-case classes in
  CSS, camelCase properties on the default import.
- Fonts: the Fontsource variable packages, `wght` axis (100 to 900). Every subset is emitted to
  `dist/assets/`; the browser fetches only those the page uses. Noto Sans Arabic draws both
  Western and Eastern Arabic digits: its latin subset holds 0-9.
- Motion: `LazyMotion` with `strict` at the composition root, the `domAnimation` features in a
  chunk of their own, `m` components only. A lint rule refuses the eager `motion` component.
- Stylelint (`stylelint.config.js`, `npm run lint:css`, in the gate) holds every stylesheet to
  logical properties, values and units, raw colors and sizes in `base.css` only, but for a theme's
  board lists (`[tokens]`), and kebab-case class names. It is version 17: version 18 needs Node
  24.15, above the floor of 24.2.

**The texts (issue #10).**

- i18next with react-i18next, started in `src/app/` before the first render. The texts are
  TypeScript modules bundled with the build, one per language.
- Arabic is the default and the fallback; English is switched to at runtime. `<html lang dir>`
  starts as Arabic, right to left, in `index.html` and follows the language from then on.
- Keys are typed from the Arabic texts, and a key one language lacks fails the type check: see
  `src/app/README.md`.
- A literal label in JSX fails the lint: `i18next/no-literal-string`, with selectors in
  `eslint.config.js` for what the plugin does not read. See `src/screens/README.md`.

**The test suites (issue #4).**

- Three suites, picked by suffix. Unit: `*.test.ts`, Vitest in Node. Integration:
  `*.int.test.ts(x)` in `src/`, Vitest browser mode in Edge, `vitest-browser-react` to render, MSW at
  the network boundary. End to end: `e2e/*.e2e.ts`, Playwright Test in Edge against the real
  backend.
- `npm run verify` runs the unit suite; `npm run verify:all` runs every suite. CI runs the unit
  and integration suites. The end-to-end suite is local only: CI cannot reach the backend.
- The end-to-end suite builds the UI and starts the backend from `BACKEND_DIR` with the `local`
  profile, on a fresh database with a generated Admin, so it never touches anyone's data. It
  needs MongoDB as replica set `rs0` on `127.0.0.1:27027`. Each run leaves its database,
  `ui-e2e-<id>`, behind: nothing here drops it.
- `scripts/e2eBackend.ts` runs that backend, and stops and starts it again when a test posts to
  `127.0.0.1:8788`, so a test sees a power cut. Windows only, as the target laptop is. With a backend
  already running, that test is skipped.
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
- **Credentials** live in memory in the control window, never stored: the user signs in each
  session. The display window uses public endpoints only, so it needs none. (2026-12-21)
- **The display learns its game** from the control window over a `BroadcastChannel`. It works
  whether the launcher opens both windows or the control window opens the display. (2026-12-21)
- **Settings** live in `localStorage`, per machine, and reach the other window through the
  `storage` event. So the display follows the control window's language, and the choice survives
  a reload. (2026-12-21) Both windows must run in one Edge profile, at the same address.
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

What the Kumite UI covers for the championship on 2027-01-02.

- **Roles using the UI:** scorekeeper and admin.
- **Two windows:** one control, one display.
- **One machine:** the UI and the backend run on the same Windows computer.
- **The target machine:** a Windows 11 laptop.
- **Delivered as an installer**, with a hand setup on that laptop as the fallback.
- **Placing the display:** both windows open on the laptop; the user moves the display
  window to the second monitor and keeps the control window on the laptop.
- **The display monitor is at most 30 inches,** not a projector and no bigger TV. (2026-12-21)
- **No speaker, and the laptop is on silent.** Nothing on the day may rely on sound: every cue
  is visual. (2026-12-21)
- **The control window tells the display window** which game to show: see `[stack]`.
- **The display shows** the running match timer and animates a point scored, a foul, match
  start, pause, resume, match end, and the winner.
- **Admin setup is in the same UI app** as scorekeeping: accounts, athletes, referees,
  creating a bout. His words: "Same UI app". The backend allows only `/control` and `/display`
  as client routes, so admin screens live under `/control` (views inside it) unless the backend
  adds a route. (2026-12-05)
- **No account list:** the backend has no endpoint for one. The account screen creates and
  deletes by username. (2026-12-21)
- **One mat** for the pilot: "We will be testing on one mat." (2026-12-05)
- **Out of scope for the pilot:** brackets, divisions, printing results, the medical timer
  (2026-12-05); sound (2026-12-21).
- **Later, not for the pilot:** the backend hosted, and the same UI opened from a link on
  phones and desktops.

## [design] Design

Layout, screens, typography and the overall look. Decided 2026-12-05, refined 2026-12-21. The
colors are in `[colors]`, the values in `[tokens]`.

On 2026-12-21 the owner delegated the looks still missing: they are proposed, used, and corrected
by him later. What is dated 2026-12-21 below is that proposal.

- **The design system's first copy lives inside the karate app**, generic in its variables,
  names and classes, and is ported out once it is proven, as the context workflow was. His
  words: "I want the first copy to live inside the karate app. But maintain the reuse and
  generic approach with variables, names, classes etc.. Once it is proven and works. I'll
  port it out if the karate app. Same thing I did for the context workflow." (2026-12-05)
- **Where it lives:** `src/design-system/` holds the base values and the generic roles, with no
  project term; `src/app/theme.css` maps the domain names onto it.
  (2026-12-05, owner approved in run #7) Since 2026-12-23 a theme fills the roles: see "How a theme
  is made" in `[tokens]`.
- **Fonts:** Noto Sans Arabic for Arabic (verified: every digit the same width, Western and
  Arabic-Indic, so the timer does not jitter) and Noto Sans for Latin text. Self-hosted via
  Fontsource, offline. (2026-12-05) Behind each, Segoe UI, then Tahoma: on every Windows 11
  machine, with Arabic. (2026-12-21) A theme can bring its own: `refined` has Alexandria, OFL-1.1, for
  both scripts, `mark` has Noto Naskh Arabic, `jersey` has Rubik and `belt` has Cairo, OFL-1.1 too. (2026-12-23)
- **Input:** keyboard and mouse. (2026-12-05)
- **Screens:** the control window on the laptop's 15.6 inch screen (2026-12-05); the display
  window on a monitor of at most 30 inches (2026-12-21).
- **Style, his words:** "I prefer minimalist and informative. Meaning, whoever looks will
  know and easily recognize. As for the control, same design and friendly to use."
  (2026-12-05)

**Display layout** (2026-12-05, from research, accepted; composition 2026-12-21), on the
1920 × 1080 stage:

- **Two halves, edge to edge:** each athlete's color field owns a half, 960 px wide. The name at
  the top, the score in the middle, the ladder at the bottom across the half's full width.
- **The clock** sits on a near-black block between the scores, not a full-height column, so the
  names and ladders get the full 960 px. Clock and score digits 300 to 365 px. Measured at
  340 px: the clock (3:00) is 687 px wide and a two-digit score 393 px, so a score centered in
  its whole half would run under the clock. It is centered in what the clock's block leaves. A clock
  of 10:00 or more is drawn at four fifths of its size, or it ran out of its block. (2026-12-23)
- **Names:** one line, 110 px, shrinking to fit but never below 64 px. A name too long for that
  takes two balanced lines at 64 px, in the height of the one line, breaking between words only (a
  hyphen does not break); past two lines it ends in an ellipsis. This replaces "one line, then an
  ellipsis", which lost family names: changed in issue #42, after the board was built in #18.
  (2026-12-22) Nothing keeps a compound such as عبد الرحمن on one line: the platform has no such
  rule, and a non-breaking space typed into the name does it. An unknown or missing name shows the
  side's label alone. No club line: the backend gives one `name` per athlete and no club.
- **Penalty ladder,** per athlete: C1 to Cn, HC, then H, where n is the backend's
  `settings.chuiLimit`. At least 100 px tall, labels at least 64 px. SHIKKAKU is shown as the
  bout's result, never as a step. A level given without the ones below it fills its own step only.
- **Senshu badge:** centered under the score, in a slot always reserved, because the word does
  not fit beside a two-digit score. This replaces "beside the score".
- **Paused:** the word for paused shows with the clock, in a reserved slot, so it never rests on
  color alone.
- **The clock's block grows into two reserved slots:** down, on the Senshu badge's row, for the
  bout's state (paused, time up, voided, or the reason it ended); up, for a lost connection, said
  only after 25 s because a reopened stream can read as lost for 20 s. The clock never moves.
  (2026-12-22)
- **The halves mirror each other,** in both languages: marker, label and name at the outer edge.
  (2026-12-22)
- **Before a game is chosen:** a calm idle state: both color fields, AKA and AO with their
  markers, no digits.
- **Winner:** the winner's half is emphasized and named as the winner, with the reason. The
  loser's half dims, still readable at 4.5:1. The final score and clock stay visible.
- **How the winner stands out** (2026-12-22): the top of the winner's half fills white with the
  name and the word winner in the side's color, as everything held on the board is white. The
  loser's half goes to its dim color. The reason sits under the clock. A draw dims neither side;
  a double disqualification dims both, except in a medal bout, which still has a winner: "both
  disqualified" then stands under how it was won. Shown once the result is approved, not before.
- **Who is out is named too** (2026-12-23): a side that lost by Hansoku, Shikkaku or Kiken says
  disqualified, or withdrew, in the place where the other says winner, at 64 px and with no animation.
  Both say it when both are disqualified, but the winner of a medal bout, who says winner.
- **The winner under a two-line name** (2026-12-22, proposed in issue #42): the word stays under
  the name, at 64 px instead of 110 px, so both fit in the filled header, clear of each other and
  of the clock's block.
- **The clock's block has rounded corners** (2026-12-23), 40 px, at the outer corners of the whole
  shape only, also when it grows. His words: "The rounded clock is better, and feels nicer." The event
  banner, and Hajime and Yame, take the place of the corners they cover. This replaces "the pill is
  the only rounded box on the display": a ladder step is square, or its corners are small, so none is
  read as one.
- **Nothing shifts when a value changes.**
- No text under 64 px. Only the clock and scores read across the hall.
- **Sides follow the mat, not the language:** AO left, AKA right by default, with a setup
  switch to swap them. Arabic mirrors text blocks only; digits and the clock stay left to
  right (`dir="ltr"`, `unicode-bidi: isolate`).
- **Scoreboard digits:** Noto Sans Arabic, or the theme's own font, at weight 800, `font-variant-numeric: tabular-nums`.

**Control layout** (2026-12-05, from research, accepted; composition 2026-12-21):

- Two halves mirroring the display's sides and colors, a live thumbnail of the display, a
  timer strip across the top, each athlete's log with undo at the bottom.
- **Keyboard and mouse both:** every action has a clickable button, and the keyboard map for
  speed: Space start or stop; A, S, D Yuko, Waza-ari, Ippon for the athlete on the left; J, K, L
  the same for the one on the right; Z and M next warning step (Shift goes back); Q and P Senshu;
  Ctrl+Z undo. The keys stay with the side of the screen when the sides are swapped (2026-12-23).
  Space works with Ctrl still held from an undo. Bound by physical key (`KeyboardEvent.code`),
  so an Arabic layout does not break it. No F5 or F11. His words:
  "I like the keyboard options, we should also allow mouse clicks as well."
- Undo and an editable event log instead of confirmation dialogs; confirm only ending the
  bout and declaring the winner.
- Targets at least 44 px. Always visible: running or paused, the current bout, and the
  under-15-seconds state.
- **One primary action at a time:** start or stop is the largest target. The buttons that score
  sit on their athlete's color; destructive ones are quieter, and apart.
- **Each button shows its key** as a small key cap, so the keyboard map teaches itself.
- **Every state exists:** hover, active, focus-visible and disabled on every interactive
  element; empty, loading and error on every list.
- **No decoration that carries no information:** no gradients, shadows, or icons as ornament.
- **The frame** (2026-12-21), once signed in: one bar, about 60 px, with the views at its start and
  the username, the role and signing out at its end; the current view gets everything under it. The
  current view is told by weight and a line, not color alone. Built in issue #19.
- **A finished bout says how it ended** in its row of the list (2026-12-23): the word winner as a tag on the
  winner's side, white with the side's color; draw, both disqualified or voided where the status stands.
- **Buttons** (2026-12-21): the primary one is filled white, so it is never read as AKA or AO; a
  quiet one is outlined grey. One height, the smallest target, in both languages.
- **A problem** (2026-12-21) is a white outline, a circled exclamation mark and a sentence. No
  color of its own: red is AKA's and amber is the clock's.
- **Signing in** (2026-12-21): one short centered form. It is placed from the top and its message
  sits under the button, so the message moves nothing. A refused password stays selected, so
  typing replaces it; with no answer from the system both fields stay.
- **Setup** (2026-12-22): the sections in a row beside the heading; a form 400 px wide beside the
  list it feeds, in sight however far the list scrolls. A bout's athletes come first, then its
  button, then what stays the same from bout to bout: format, length and panel.
- **A bout's length** (2026-12-22, proposed in issue #46): one choice, shown as m:ss in Western
  digits, the digits setting being the scoreboard's. A new bout offers the default, then the
  backend's lengths. A length that was not set is a problem under the button, naming the bout,
  with trying again and discarding.
- **Choosing a bout** (2026-12-22): one row a bout, the two athletes on their colors with marker and
  label, on the sides the settings give the display. In progress first, then waiting in the order created;
  finished ones are folded away.
- **Finding a name** (2026-12-22): matches open under the field, the first one marked by a bar and
  weight; Enter or Tab takes it.
- **A dropdown's arrow** (2026-12-23) stands 16 px in from the edge.
- **Deleting an athlete or referee** (2026-12-22) asks nothing and offers an undo in its place.
- **Settings** (2026-12-22): a view of its own, one column as wide as a short form, in the middle of
  the window in both languages (2026-12-23), its texts starting where the language reads from. A choice of
  two shows both as radio buttons in outlined boxes, the chosen one outlined white; a side shows
  its marker and names. On the sign-in page the other language is a quiet button in the top
  corner.
- **The scoring view** (2026-12-22; changed 2026-12-23 from the owner's feedback, where dated), for
  1366 × 690 and up with nothing but the logs scrolling, and a message too long for its place:
  - **The clock and scores read at a glance from the preview,** the display itself in the middle at
    about twice the size of the strip's 32 px, which stays as decided.
  - **The buttons sit as their keys do:** Senshu above, scores in the middle, penalties below, left
    to right in both languages. Held Senshu is filled white, as on the display.
  - **One primary button:** start or stop; ending the bout once the time is up or a result is
    suggested; another bout once it is over.
  - **The clock's button** (proposed in issue #52) says stop from the moment start is pressed, and keeps
    saying so until the clock has been seen to stop, for half a second. It always says what the next Space does; the
    state beside it says what the clock is doing.
  - **After the system stopped with the clock running** (proposed in issue #56): start is off, and "Set
    the time" is the primary button, until the time there is confirmed as it is or corrected. The
    message line says so first, whatever else it holds. In that question Space types nothing, and an
    empty field is refused, never taken for zero.
  - **State:** a word at the strip's end, boxed while the clock stands still mid-bout; under it, one
    line for reconnecting or the near end, the first that applies.
  - **A suggested result** (2026-12-23, from the owner's mock-up) is a dashed card under the add-time
    buttons, headed as a suggestion the officials decide on. It says who wins on one line and why on the
    next. Where the reason is what the other side did, it names that side: "Red wins", then "Blue
    disqualified from the bout". Ending the bout names it the same way. The card holds the button that
    ends the bout, the one primary button then.
  - **While the clock runs** (2026-12-23) the same place says at once why to stop it, in a solid white
    outline with the alert mark: "Blue leads by 8 points. Stop the clock." It only informs, and holds no
    button: a second click on one would land on ending the bout, which takes its place.
  - **The card gives way to messages** (2026-12-23): whatever failed, or must be looked at, has the place
    to itself, and the primary button is the strip's again. The notice to stop the clock, and a result
    after a press that was not taken, follow as its last sentence.
  - **Adding time** (2026-12-23): under the preview, one button for each step the backend offers, 10, 20
    and 30 s by default. It works while the clock runs, which runs on, and after the time is up, which
    takes the bout up again. It is off once the bout is over and while the time waits to be confirmed.
  - **Keys that do not reach the window** (proposed in issue #56): a white frame around the whole view,
    its top a filled white band with the sentence. It lies in the empty padding, so nothing moves and
    every button still takes a click; a click on the band only brings the keys back.
  - **One place for messages,** always there, between the logs (2026-12-23): what was recorded, or in a
    white outline what was not and why. The longest lie over the button that opens the display, and
    scroll only past that.
    A failure stays until hidden. Several are told one after the other, the one that protects the
    result first: the order is in `[facts]` of `src/business/README.md`.
  - **Each athlete's log** (2026-12-23) stands under their half and follows it when the sides are
    swapped. It holds scores, penalties and Senshu, newest first. Starts, stops and added time are left
    out: they cannot be cancelled and would push the rest out of sight.
  - **Undo** (2026-12-23) is an arrow and the word, in a white outline, on every entry of a log and at
    the foot of each half, where it takes back that athlete's newest entry and names it. Ctrl+Z takes
    back the newest of the whole bout, so its key caps show on the half that holds it.
  - **Ending** asks who won and why, starting from the backend's suggestion. The question opens with
    nothing focused that a late Space or Enter could press. An admin can void the bout from there.
  - **Reopening** (proposed in issue #49): once a bout is approved, an admin's quiet button for it
    stands where ending did, and asks for a reason. A scorekeeper reads, under the state, that an admin
    can. The button stands there too while a result waits for approval, as when a reopening stopped halfway.
    The message line then says when the clock is at 0:00 and must be set to fight on.
  - **Leaving:** the clock must stop first, as the keys work it in this view only.
- Admin separate from live scoring and locked while a bout runs. Admin is a view inside
  `/control`: see `[scope]`.

**Decided with the tokens** (2026-12-05; his words: "I agree with your recommendations." Values
in `[tokens]`):

- **The display scales as one stage:** designed on 1920 × 1080, sizes in px on that stage,
  scaled to fill the window. Another screen size changes nothing in the code.
- **Exact sizes:** digits 340 px, names 110 px, labels 64 px.
- **Penalty ladder:** white outlined steps on the athlete's color, filled white when given.
  The label is white until given, then the athlete's color, so fill and color both change. The
  outline is 6 px, about 1.7 mm on a 24 inch 1080p monitor. (2026-12-21)
- **Senshu badge:** a white pill, 120 px tall and fully rounded, with SENSHU in the athlete's own
  color, 64 px at weight 800. White on a side means "held", as a given ladder step does; amber
  stays the clock's alone. Its ends are fully rounded and a ladder step is square or nearly, so it is never
  read as one. (2026-12-21)
- **Control window:** a dark surface with the same red and blue halves; text 16, 20, 24 and
  32 px; spacing on an 8 px grid; corners 12 px (4 px until 2026-12-23); a 3 px white focus ring.

**Themes and corners** (2026-12-23, from the owner's feedback on the first screens):

- **Each window has a theme of its own.** Everyone picks the control window's, and only an Admin sees
  and picks the display's: "the user to pick what they prefer (the theme they want) and the admin
  decides the display theme." The preview on the scoring desk has the display's, so it shows exactly
  what the audience sees. The role rule is the screen's: both are kept on the machine.
- **`refined` is the default in both** (approved 2026-12-23, design A): the dark theme's colors in
  Alexandria, filled score buttons, 8 px corners, and the word winner beside the side's label. It
  differs from its mock-up where the mock-up did not hold up:
  - Beside a name on two lines the word winner is 70 px, not 100 px: it touched the first line.
  - A name stands up to 18 px higher, clear of the event banner.
  - Eastern Arabic digits on the clock and in the scores are Noto's: Alexandria's differ in width.
- **`signage`** (approved 2026-12-23, design B): marigold holds the time and the penalties, like a road
  sign. The ladders stand on one strip that runs up into the clock's block; paused, or the result, is a dark
  sign on it; near the end the clock's sign turns over, marigold on ink. On the desk the timer strip is
  that sign. It differs from its mock-up where the mock-up did not hold up:
  - The scores are 365 px, not 380: 28 came within 18 px of the clock's sign.
  - A name stands up to 18 px higher, clear of the event banner, as in `refined`.
  - A result of two lines has a taller sign, which starts nearer the digits.
  - The timer strip's corners are 12 px, as the halves' under it, not 16.
- **`mark`** (approved 2026-12-23, design C): the score stands in the athlete's own sign, a red circle or a
  blue square, on a pale board, and the clock between two lines. A lost side turns grey. On the desk the
  halves are white under a header in the side's color, and a button fills with that color when held. The font
  is Noto Naskh Arabic, with the Latin letters and digits it brings. It differs from its mock-up where the
  mock-up did not hold up:
  - The scores are 320 px, not 350: 28 touched the edge of the circle. The clock is 360 px, not 370, for
    10:00 to fit.
  - The strokes are thinner than in the other themes, so a term's translation is at weight 600, not 400, and the
    desk's buttons at 700, not 600.
  - The signs stand 8 px lower, clear of the event banner.
  - Hajime and Yame, which the mock-up did not show, are a sign in ink over the clock.
- **`jersey`** (approved 2026-12-23, design D): the scores are the numbers on a sports shirt, white with a
  black outline, in Rubik at its heaviest; the clock hangs from the top edge; the winner's whole half turns
  white. On the desk the timer strip is a white band from edge to edge, the buttons are black, and a log's
  rows have their side's color. Every box is square but the clock's block. It differs from its mock-up where
  the mock-up did not hold up:
  - The clock is 300 px, not 240, as large as in the other wide fonts. The scores are 500 px, not 600: a
    name on two lines leaves 557 at most, and the larger clock takes the rest. One size for one digit and two.
  - The label, the Senshu badge and the word winner stand one under the other: with this clock the last two do
    not fit side by side. The badge is 88 px tall, not 112.
  - Nothing is over the clock, so its block grows to the sides: a result is on one line, and a lost connection
    is told on a sign beside the block, on the half that has not won.
  - The event banner comes in under the digits, over the bout's state, which it hides for its 2.5 s.
  - The clock's round corners are 40 px, not 44.
- **`belt`** (approved 2026-12-23, design E): a red and a blue belt meet at a black knot, which is the clock, on
  a mat's green, with the names and the ladders on the mat. The belts, the knot and the desk's halves are
  stitched. It differs from its mock-up where the mock-up did not hold up:
  - The label stands 16 px higher and the name 31, and the scores are 340 px, not 355, and 17 px lower: the
    event banner, which the mock-up did not show, covered a name's dots and the top of the digits.
  - The ladder's red is a step darker: the mock-up's was 4.48:1 on the green.
  - A lost connection is told inside the knot, over the digits, so the knot never grows over a name.
  - Beside a name on two lines the word winner is 64 px, clear of the first line.
  - The knot's corners are square with square corners, and its stitching with them.
- **A ladder step can have rounded corners** (2026-12-23), in a theme whose mock-up has them: small ones,
  so it is still never read as the Senshu badge. They are square with square corners.
- **A theme is picked from a list,** as seven do not fit a row of buttons. Each setting says in its
  label which screen it is for.
- **A dark theme stored before the display had one of its own** counts as no choice: the settings are
  stored whole, and dark was the default. A light one was chosen, and stays.
- **A theme is a profile:** "variables that work as a unit when the theme is pulled", with "per
  component theme variable that makes each component change according to the theme". See "How a
  theme is made" in `[tokens]`.
- **Corners are rounded or square,** chosen apart from the theme, in both windows. Rounded is the
  default. A shape with a meaning does not change: the markers and the Senshu badge.
- **In the light theme** what is white in the dark one turns dark: the primary button, the focus ring,
  a message's outline, the frame of lost keys. On a side's color the ring and a field's edge are white
  in both, as the greys are too weak there. Fields
  are white inside, so they stand off the grey surface.

**Words the settings add** (2026-12-22), drafted by the wording rules. Each language is named in
itself (`languageNames`): العربية, English.

| Word                          | Arabic                                               | English                                                  |
| ----------------------------- | ---------------------------------------------------- | -------------------------------------------------------- |
| The view's name               | الخيارات                                             | Settings                                                 |
| Language                      | اللغة                                                | Language                                                 |
| The side on the left          | الجهة على يسار لوحة النتائج                          | Side on the left of the scoreboard                       |
| Digits                        | أرقام لوحة النتائج                                   | Scoreboard digits                                        |
| Western, before 123           | عادية                                                | Western                                                  |
| Eastern Arabic, before ١٢٣    | مشرقية                                               | Eastern Arabic                                           |
| The control window's theme    | مظهر لوحة التحكم (هذه النافذة)                       | Control window appearance (this window)                  |
| The display's theme           | مظهر شاشة العرض (ما يراه الجمهور)                    | Display appearance (what the audience sees)              |
| Refined, signage, dark, light | الحالي المحسّن، لافتة الصالة، داكن، فاتح              | Current, refined; Hall signage; Dark; Light              |
| The mark theme                | العلامة                                              | The mark                                                 |
| The jersey theme              | رقم القميص                                           | Shirt number                                             |
| The belt theme                | الحزام                                               | The belt                                                 |
| Corners                       | زوايا الشاشتين                                       | Corners, on both screens                                 |
| Rounded, square               | مستديرة، قائمة                                       | Rounded, Square                                          |
| Near-end warning              | تنبيه اقتراب النهاية (بالثواني المتبقية)             | Clock warning (seconds left)                             |
| A warning time not accepted   | يلزم إدخال عدد صحيح من الثواني بين {{min}} و{{max}}. | Enter a whole number of seconds from {{min}} to {{max}}. |

## [colors] Colors

The palette, and what each color means on screen. Decided 2026-12-05; the values are in
`[tokens]`.

- **The two athletes in WKF colors:** AKA red, AO blue. (2026-12-05)
- **Theme: color fields.** Solid deep red (#C8102E, about 5.9:1 with white) and deep blue
  (#0057B8, about 6.9:1) panels with white digits; the clock on a near-black block between them.
  Monitor matte where possible, full brightness. (2026-12-05, from research, accepted)
- **Never color alone:** each side carries an AKA or AO label and its own marker shape (for
  example AKA a filled circle, AO a filled square), for color-blind viewers.
- **Marker shapes:** AKA a filled circle, AO a filled square (2026-12-05) with no rounded
  corners. Each is sized by the label it sits beside, so it follows the text in both windows; the
  square is 0.875 of the circle, which makes their areas look equal. (2026-12-21)
- **The clock:** white digits on its near-black block (`#121212`, `--color-band`); under 15
  seconds the digits turn amber (`#FFB81C`), not red, which would read as AKA. (2026-12-05)
- **The control window:** a dark surface (`#121212`) with the same red and blue halves.
  (2026-12-05) In the light theme a light one (`#F3F5F8`), with the same halves. (2026-12-23)
- **Near the end on a light surface** the strip's clock and words are a dark amber (`#8A4B00`): the
  bright one cannot be read there. (2026-12-23)
- Values for every color are in `[tokens]`. His words: "I agree with your recommendations."
  (2026-12-05)
- Contrast at least 4.5:1 for text (3:1 large), 3:1 for non-text marks (WCAG 2.2).

## [tokens] Tokens

The design as CSS custom properties: the values for the token groups (color, typography,
spacing, motion), and the settings the app changes at run time. The rules behind them stay in
`[design]`, `[colors]`, `[texts]` and `[animations]`.

Decided 2026-12-05. His words, on the recommended values: "I agree with your recommendations."
Added 2026-12-23: how a part grows and where the clock hangs from, with the jersey theme; the stitching and the place of a lost connection, with the belt theme; what a desk's half stands on and the referee's banner, with the mark theme; the board's arrangement and the timer strip's own surface, with the signage theme; the refined theme and the names it needed, the light theme, the corners, the names of one component alone, and
`--color-text-off`, apart from the outline because a light outline is too weak for text.
Added 2026-12-22: `--duration-banner-min`. Added 2026-12-21: the font fallback, the Senshu badge's weight and radius, the ladder outline,
the markers, the reduced-motion hold, and the control window's greys, primary button, heading
weight, outline, alert mark and form width; the flash period went from 333 to 350 ms.

**One owner.** Once filled, the code is the single owner of the values: the design system's
base values in `src/design-system/`, the themes that pick from them in `src/app/themes/`, and
`src/app/theme.css`, mapping the names. This section is the record of the decision.
`npm run check:theme` fails when the names or the values they come to, under any theme or corners,
differ from the tables below, so a changed value changes here too.

**How a theme is made** (2026-12-23). One file, `src/app/themes/<name>.css`, holding every value of the
look and taking effect as a unit under `data-theme="<name>"`: on `<html>`, or on a part of the page, as
the display's preview has. No component asks which theme is on.

It fills every role, and may also set a name below that one component draws with alone, such as
`--side-button-fill` or `--clock-size`, which otherwise has the value for all. It gets tables of its own
below, headed with its name, of what differs. The steps are in `[theme]` of `src/app/README.md`.

Each role and name points at a value in `base.css`, never a raw one. The exceptions are `--board-rows`
and `--half-columns`: a list only one theme uses is written in that theme's file. The one for all, and
one several themes use, stay in `base.css`.

What is not a theme's: the sizes a click needs, spacing and motion, which hold the layout; whether corners
are square, a setting of its own in `src/app/corners.css`; and the wording.

**A theme's fonts** load only when a window shows that theme, and before it does: at the start the first
frame waits for them, and the display takes another theme once its fonts are there, a second at the most
(`src/app/themeFonts.ts`).

**How sizes follow the screen.** The display is designed on a 1920 × 1080 stage: its sizes are
px on that stage, and the stage scales to fill the window. Another size or resolution
changes nothing in the code. The control window uses its sizes as they are (laptop, 15.6 inch).

**Generic and app names.** The design system inside the app stays generic (see `[design]`):
base values and roles with no project term. The names below with a domain term (`aka`, `ao`,
`band`, `senshu`, `ladder`, `marker`, `display`) belong to the app's theme, which maps them onto the
generic tokens. The values hold either way.

**The values of every theme,** unless its own table below gives another. A theme's table holds only
what it changes, so it reads as what makes it that theme.

**Color**

| Token                    | Value         | Use                                                                                     |
| ------------------------ | ------------- | --------------------------------------------------------------------------------------- |
| `--color-aka`            | `#C8102E`     | AKA panel, control's AKA half (5.9:1 with white)                                        |
| `--color-ao`             | `#0057B8`     | AO panel, control's AO half (6.9:1 with white)                                          |
| `--color-on-side`        | `#FFFFFF`     | digits, names, marks, ladder steps and the Senshu badge's fill on the AKA and AO panels |
| `--color-aka-dim`        | `#4A0A14`     | AKA panel once the bout is lost                                                         |
| `--color-ao-dim`         | `#06254A`     | AO panel once the bout is lost                                                          |
| `--color-on-side-dim`    | `#BDBDBD`     | digits, names, marks and ladder steps on a dimmed panel (8.2:1 at the least)            |
| `--color-band`           | `#121212`     | the clock's block, and the edges of an event banner                                     |
| `--color-clock`          | `#FFFFFF`     | clock digits, and the words on the band (18.7:1)                                        |
| `--color-near-end`       | `#FFB81C`     | clock digits under 15 s (10.8:1 on the band)                                            |
| `--color-band-near-end`  | `#121212`     | the clock's block under 15 s                                                            |
| `--board-fill`           | `transparent` | the board under the halves, where a side's color leaves it free                         |
| `--color-on-board`       | `#FFFFFF`     | a name on the board's fill                                                              |
| `--color-on-board-dim`   | `#BDBDBD`     | the same, once the bout is lost                                                         |
| `--ladder-aka`           | `#C8102E`     | AKA's ladder where it stands on the board's fill                                        |
| `--ladder-ao`            | `#0057B8`     | AO's ladder there                                                                       |
| `--ladder-aka-dim`       | `#4A0A14`     | AKA's ladder there, once the bout is lost                                               |
| `--ladder-ao-dim`        | `#06254A`     | AO's ladder there, once the bout is lost                                                |
| `--state-fill`           | `transparent` | a sign behind the bout's state and a lost connection                                    |
| `--state-color`          | `#FFFFFF`     | those words                                                                             |
| `--referee-fill`         | `#121212`     | the banner of the referee's own calls, Hajime and Yame                                  |
| `--referee-color`        | `#FFFFFF`     | its words                                                                               |
| `--color-surface`        | `#121212`     | control window background                                                               |
| `--color-raised`         | `#242424`     | control: a quiet button under the pointer, and a button that is off                     |
| `--color-text`           | `#FFFFFF`     | control window text (18.7:1)                                                            |
| `--color-text-muted`     | `#BDBDBD`     | control: text that ranks below the rest (10.0:1 on the surface)                         |
| `--color-text-off`       | `#8C8C8C`     | control: text of a button or field that is off (4.6:1 raised)                           |
| `--color-outline`        | `#8C8C8C`     | control: edge of a field or quiet button (5.6:1 on the surface, 4.6:1 raised)           |
| `--color-focus`          | `#FFFFFF`     | control focus ring                                                                      |
| `--color-action`         | `#FFFFFF`     | control: fill of the primary button                                                     |
| `--color-action-hover`   | `#E0E0E0`     | the primary button under the pointer                                                    |
| `--color-action-active`  | `#BDBDBD`     | the primary button, pressed                                                             |
| `--color-on-action`      | `#121212`     | text on the primary button (18.7:1, 10.0:1 pressed)                                     |
| `--timer-color`          | `#FFFFFF`     | the timer strip's clock                                                                 |
| `--timer-color-near-end` | `#FFB81C`     | the timer strip's clock and words near the end (10.8:1 on the surface)                  |
| `--timer-words-near-end` | `#FFB81C`     | the strip's words near the end, apart from its clock                                    |
| `--timer-fill`           | `transparent` | the timer strip; the names below are for what is on it                                  |
| `--timer-fill-near-end`  | `transparent` | behind the strip's clock near the end                                                   |
| `--timer-color-muted`    | `#BDBDBD`     | text that ranks below the rest                                                          |
| `--timer-color-off`      | `#8C8C8C`     | text of a button that is off                                                            |
| `--timer-raised`         | `#242424`     | a quiet button under the pointer, and one that is off                                   |
| `--timer-pressed`        | `#121212`     | a quiet button, pressed                                                                 |
| `--timer-outline`        | `#8C8C8C`     | edge of a quiet button                                                                  |
| `--timer-action`         | `#FFFFFF`     | the primary button                                                                      |
| `--timer-action-hover`   | `#E0E0E0`     | the primary button under the pointer                                                    |
| `--timer-action-active`  | `#BDBDBD`     | the primary button, pressed                                                             |
| `--timer-on-action`      | `#121212`     | text on the primary button                                                              |
| `--field-fill`           | `transparent` | inside of a field; a dark one shows the surface or the side it is on                    |
| `--side-focus`           | `#FFFFFF`     | focus ring drawn on a side's color, where a theme's own may be too weak                 |
| `--side-button-fill`     | `transparent` | a score, penalty or Senshu button at rest                                               |
| `--side-button-outline`  | `#FFFFFF`     | its edge                                                                                |
| `--panel-stitching`      | `none`        | stitching on a side's half on the scoring desk, as an image                             |
| `--side-choice-mark`     | `#121212`     | the dot of the chosen winner, on white                                                  |
| `--log-row-fill`         | `#242424`     | a row of the event log                                                                  |
| `--log-row-side`         | `0%`          | how much of the side's color is mixed into that row                                     |
| `--dialog-backdrop`      | `#121212`     | what lies over the view behind a question, at three quarters                            |

**Typography**

| Token                     | Value                                                         | Use                                                                           |
| ------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `--font-arabic`           | `"Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif` | Arabic text                                                                   |
| `--font-latin`            | `"Noto Sans Variable", "Segoe UI", Tahoma, sans-serif`        | Latin text                                                                    |
| `--font-digits`           | `"Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif` | clock and scores                                                              |
| `--font-digits-weight`    | `800`                                                         | clock and scores                                                              |
| `--font-digits-numeric`   | `tabular-nums`                                                | `font-variant-numeric` for clock and scores                                   |
| `--font-senshu-weight`    | `800`                                                         | the Senshu badge's label                                                      |
| `--font-label-weight`     | `700`                                                         | labels and the bout's state on the display                                    |
| `--font-name-weight`      | `700`                                                         | an athlete's name on the display                                              |
| `--font-meaning-weight`   | `400`                                                         | a term's translation beside the term                                          |
| `--size-display-digits`   | `340px`                                                       | scores, and the marks of an idle board (stage px; range 300 to 365)           |
| `--size-display-names`    | `110px`                                                       | names, shrinking to `--size-display-label`, then 2 rows (stage px)            |
| `--size-display-label`    | `64px`                                                        | ladder and Senshu labels; the smallest text on the display                    |
| `--name-lift`             | `0px`                                                         | how far a name is lifted in its row, for a font that sits low (stage px)      |
| `--clock-size`            | `340px`                                                       | the clock (stage px); four fifths of it from 10:00 on, to fit the block       |
| `--clock-colon-lift`      | `9%`                                                          | how far the clock's colon is lifted to stand at mid height, in its own height |
| `--winner-size`           | `110px`                                                       | the word winner (stage px)                                                    |
| `--winner-size-two-lines` | `64px`                                                        | the same, with a name on two lines (stage px)                                 |
| `--banner-size`           | `110px`                                                       | the Japanese term on the event banner (stage px)                              |
| `--size-text-sm`          | `16px`                                                        | control: body                                                                 |
| `--size-text-md`          | `20px`                                                        | control: buttons                                                              |
| `--size-text-lg`          | `24px`                                                        | control: headings                                                             |
| `--size-text-xl`          | `32px`                                                        | control: the timer strip and scores                                           |
| `--size-side-total`       | `32px`                                                        | control: the score on a side's half                                           |
| `--font-strong-weight`    | `600`                                                         | control: headings, buttons and labels                                         |

**Spacing**

| Token                      | Value                                         | Use                                                                                         |
| -------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `--space-1` to `--space-6` | `8px`, `16px`, `24px`, `32px`, `48px`, `64px` | gaps and padding, an 8 px grid                                                              |
| `--size-stage-inline`      | `1920px`                                      | the stage's width, before scaling                                                           |
| `--size-stage-block`       | `1080px`                                      | the stage's height, before scaling                                                          |
| `--size-clock-block`       | `784px`                                       | the clock's block: `3:00` and 48 px on each side (stage px)                                 |
| `--size-ladder-height`     | `100px`                                       | penalty ladder per athlete (stage px)                                                       |
| `--size-ladder-outline`    | `6px`                                         | outline of a ladder step (stage px)                                                         |
| `--size-senshu-badge`      | `120px`                                       | Senshu badge's height (stage px)                                                            |
| `--radius-senshu-badge`    | `9999px`                                      | Senshu badge: fully rounded ends                                                            |
| `--size-marker-aka`        | `1em`                                         | the AKA circle, in em of the label it sits beside                                           |
| `--size-marker-ao`         | `0.875em`                                     | the AO square, in em of the label it sits beside                                            |
| `--size-target-min`        | `44px`                                        | smallest click target in the control window                                                 |
| `--size-alert-mark`        | `1em`                                         | control: the mark beside a problem, in em of the text it sits beside                        |
| `--size-control-outline`   | `2px`                                         | control: outline of a field, a button or a message                                          |
| `--timer-padding`          | `0px`                                         | control: padding of the timer strip, twice that at its ends; taken from the space around it |
| `--timer-bleed`            | `0px`                                         | control: how far the timer strip reaches past the desk's edges                              |
| `--size-key-outline`       | `2px`                                         | control: outline of a key cap                                                               |
| `--size-letter-reach`      | `6px`                                         | control: room under a clipped line, for the dots of a last yeh                              |
| `--size-form`              | `400px`                                       | control: width of a short form                                                              |
| `--focus-ring-width`       | `3px`                                         | control focus ring                                                                          |

**Corners** (2026-12-23). The value is for rounded ones, and a theme can give its own; square ones are
the same in every theme.

| Token                | Value  | Square | Use                                                                                   |
| -------------------- | ------ | ------ | ------------------------------------------------------------------------------------- |
| `--clock-radius`     | `40px` | `0px`  | the clock's block, and the event banner where it covers the block's corner (stage px) |
| `--clock-radius-end` | `40px` | `0px`  | the lower corners of the clock's block (stage px)                                     |
| `--ladder-radius`    | `0px`  | `0px`  | a step of the ladder, in em of its label                                              |
| `--button-radius`    | `12px` | `0px`  | buttons, the views in the bar, a bout to choose                                       |
| `--key-radius`       | `6px`  | `0px`  | the key cap on a button, and a side's mark beside a suggested result                  |
| `--field-radius`     | `12px` | `0px`  | fields, choices and the names found under a field                                     |
| `--panel-radius`     | `12px` | `0px`  | a side's half on the scoring desk and in the bout form                                |
| `--preview-radius`   | `12px` | `0px`  | the display's preview                                                                 |
| `--log-row-radius`   | `12px` | `0px`  | a row of the event log                                                                |
| `--dialog-radius`    | `12px` | `0px`  | a question over the view                                                              |
| `--radius`           | `12px` | `0px`  | any other box: a message, the state of a stopped clock                                |

A shape with a meaning takes no part in this: the AKA circle, the AO square and the Senshu badge. A focus ring follows the corners of what it is around.

**The board's arrangement** (2026-12-23, issue #66). `--board-rows` is the board from top to bottom, and
`--half-columns` a half from its outer edge to the middle, the same for both halves. Each names the lines
of a grid by the part that starts there; the part goes by the name, so a theme moves it by moving its
line, over or under any other. A part that is told an end as well has `-start` and `-end`.

| Line     | What it places                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------- |
| `side`   | where the side's color is: the whole half, a band, or a shape                                   |
| `header` | what fills in for the winner; the next three lie within it                                      |
| `label`  | the marker, AKA or AO, and its meaning                                                          |
| `name`   | the athlete's name, 154 px tall; its columns also hold the label                                |
| `winner` | the word winner                                                                                 |
| `score`  | the score, in the middle of its rows and columns                                                |
| `badge`  | the Senshu badge, from its line down, in the middle of its columns                              |
| `ladder` | the penalties, 100 px tall, always as wide as the half                                          |
| `banner` | the event banner, rows only: over the top of the clock's block, clear of names and digits       |
| `clock`  | the clock's block, rows only: from the top of the clock to where a block of a fixed height ends |

| Token            | Value                                                                                                                                                                                                                      | Use                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `--board-rows`   | `[side-start header-start] 24px [label] 89.6px [name] 154px [winner] 16px [banner-start] 112px [header-end score-start clock-start] 40px [banner-end] 320.4px [score-end badge] 176px [clock-end ladder] 148px [side-end]` | the rows: 1080 px in all             |
| `--half-columns` | `[side-start score-start badge-start] 48px [name-start winner-start] 520px [score-end badge-end] 344px [name-end winner-end] 48px [side-end]`                                                                              | the columns of a half: 960 px in all |

| Token                 | Value     | Use                                                                                                                                                                            |
| --------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--names-on`          | `side`    | the label and the name stand on the side's color, or on the `board`'s fill                                                                                                     |
| `--label-ink`         | `board`   | on the board's fill, the label is written as the name is, or in the color of its `side`; the marker always has the side's                                                      |
| `--senshu-on`         | `side`    | as `--names-on`, for the Senshu badge                                                                                                                                          |
| `--ladder-on`         | `side`    | as `--names-on`, for the penalties                                                                                                                                             |
| `--side-shape-aka`    | `none`    | a shape cut out of AKA's color, for `clip-path`                                                                                                                                |
| `--side-shape-ao`     | `none`    | the same for AO                                                                                                                                                                |
| `--side-stitching`    | `none`    | stitching on the side's color, as an image                                                                                                                                     |
| `--winner-fills`      | `header`  | what turns to the other color for the winner: the header, or the whole `half`                                                                                                  |
| `--winner-align`      | `start`   | the word winner, in its columns                                                                                                                                                |
| `--score-outline`     | `0px`     | outline of a score, half of it outside the digits, in the color of the clock's block                                                                                           |
| `--score-grows-from`  | `50%`     | how far down a new score stays in place as it grows for a moment                                                                                                               |
| `--winner-grows-from` | `50%`     | the same for the winner's name and the word winner, which beat as one, from the top of the header                                                                              |
| `--clock-fit`         | `start`   | the clock's block is as tall as what is in it, or with `stretch` as its lines                                                                                                  |
| `--clock-lead`        | `0px`     | how far the block starts over the clock                                                                                                                                        |
| `--clock-height`      | `360.4px` | the clock's own row in the block; the state comes under it                                                                                                                     |
| `--clock-rule`        | `0px`     | a line over and under the clock                                                                                                                                                |
| `--state-lift`        | `24px`    | how far a result of two lines starts over the state's place                                                                                                                    |
| `--clock-hangs-from`  | `middle`  | where the clock's block is; from the `top` edge nothing is over it: it grows to the sides, a lost connection is told beside it, and the event banner comes in under its digits |
| `--clock-stitching`   | `none`    | a line of stitching, 20 px inside the edge of the clock's block, as a border                                                                                                   |
| `--notice-lead`       | `120px`   | how far the block starts over the clock once a connection is lost; a badge of another height needs its own                                                                     |
| `--notice-inset`      | `8px`     | how far under the block's top that is told                                                                                                                                     |
| `--desk-side-on`      | `side`    | control: a half's parts stand on the side's color, or on a sheet of the lettering's color with a header in the side's                                                          |

**Motion**

| Token                     | Value      | Use                                                                                     |
| ------------------------- | ---------- | --------------------------------------------------------------------------------------- |
| `--duration-fast`         | `100ms`    | shortest motion                                                                         |
| `--duration-slow`         | `500ms`    | longest motion; any value from 100 to 500 ms is allowed, one outside needs his sign-off |
| `--duration-banner`       | `2500ms`   | how long an event banner stays                                                          |
| `--duration-banner-min`   | `1000ms`   | how long a banner is sure to stay when another event waits for it                       |
| `--duration-notice-delay` | `25000ms`  | how long a connection is lost before the display says so                                |
| `--duration-reduced-hold` | `1000ms`   | under reduced motion: how long the color of a score or foul holds                       |
| `--flash-period-min`      | `350ms`    | at most 3 flashes a second                                                              |
| `--pulse-period-winner`   | `1000ms`   | winner pulse, 1 Hz or slower                                                            |
| `--ease-enter`            | `ease-out` | something entering                                                                      |
| `--ease-exit`             | `ease-in`  | something leaving                                                                       |

**`refined`: the default** (2026-12-23, approved by the owner as design A: "I like all the designs you've
made", "land A first"). The dark theme's colors, in one wide font.

| Token                     | Refined                                                                                     | Use                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `--font-arabic`           | `"Alexandria Variable", "Segoe UI", Tahoma, sans-serif`                                     | one font for both scripts                                                             |
| `--font-latin`            | `"Alexandria Variable", "Segoe UI", Tahoma, sans-serif`                                     |                                                                                       |
| `--font-digits`           | `"Alexandria Digits Variable", "Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif` | the first has no Eastern Arabic digits, whose widths differ, so the second draws them |
| `--font-name-weight`      | `600`                                                                                       |                                                                                       |
| `--name-lift`             | `12px`                                                                                      | Alexandria sits lower in its line than Noto                                           |
| `--clock-size`            | `300px`                                                                                     | `3:00` as wide as in Noto at 340 px                                                   |
| `--clock-colon-lift`      | `11.5%`                                                                                     |                                                                                       |
| `--winner-align`          | `end`                                                                                       | at the half's inner edge, beside the label                                            |
| `--winner-size`           | `100px`                                                                                     |                                                                                       |
| `--winner-size-two-lines` | `70px`                                                                                      | clear of the first line of the name, which reaches under it                           |
| `--side-button-fill`      | `rgb(0 0 0 / 34%)`                                                                          | a third darker than the side's color; white on it is over 10:1                        |
| `--side-button-outline`   | `transparent`                                                                               |                                                                                       |
| `--size-key-outline`      | `1.5px`                                                                                     |                                                                                       |
| `--button-radius`         | `8px`                                                                                       |                                                                                       |
| `--field-radius`          | `8px`                                                                                       |                                                                                       |
| `--panel-radius`          | `8px`                                                                                       |                                                                                       |
| `--preview-radius`        | `8px`                                                                                       |                                                                                       |
| `--log-row-radius`        | `8px`                                                                                       |                                                                                       |
| `--dialog-radius`         | `8px`                                                                                       |                                                                                       |
| `--radius`                | `8px`                                                                                       |                                                                                       |

| Token          | Refined                                                                                                                                                                                                             | Use                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `--board-rows` | `[side-start header-start] 24px [label winner] 89.6px [name] 170px [banner-start] 112px [header-end score-start clock-start] 40px [banner-end] 320.4px [score-end badge] 176px [clock-end ladder] 148px [side-end]` | the word winner starts at the label's line |

**`signage`: hall signage** (2026-12-23, approved by the owner as design B). Marigold, with ink on it, holds
the time and the penalties, like a road sign.

| Token                     | Signage                                                                                     | Use                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `--color-aka`             | `#B3121D`                                                                                   | white on it 6.9:1                                        |
| `--color-ao`              | `#123C9C`                                                                                   | white on it 9.7:1                                        |
| `--color-aka-dim`         | `#4B0F12`                                                                                   |                                                          |
| `--color-ao-dim`          | `#0C1F4D`                                                                                   |                                                          |
| `--color-on-side-dim`     | `#DCD3C4`                                                                                   | 10.2:1 at the least                                      |
| `--color-band`            | `#FFC21F`                                                                                   | the sign                                                 |
| `--color-clock`           | `#1B1710`                                                                                   | 11.0:1                                                   |
| `--color-near-end`        | `#FFC21F`                                                                                   | 11.0:1: near the end the sign turns over                 |
| `--color-band-near-end`   | `#1B1710`                                                                                   |                                                          |
| `--board-fill`            | `#FFC21F`                                                                                   | behind the ladders, one surface with the clock's block   |
| `--color-on-board`        | `#FFF8E8`                                                                                   |                                                          |
| `--color-on-board-dim`    | `#C9BFA9`                                                                                   |                                                          |
| `--ladder-aka`            | `#A80F19`                                                                                   | a step darker than the side's red: 4.7:1                 |
| `--ladder-ao`             | `#123C9C`                                                                                   | 6.0:1                                                    |
| `--ladder-aka-dim`        | `#A80F19`                                                                                   | the strip is both sides', so a lost bout does not dim it |
| `--ladder-ao-dim`         | `#123C9C`                                                                                   |                                                          |
| `--state-fill`            | `#1B1710`                                                                                   | the state is a sign of its own                           |
| `--state-color`           | `#FFC21F`                                                                                   |                                                          |
| `--referee-fill`          | `#FFC21F`                                                                                   |                                                          |
| `--referee-color`         | `#1B1710`                                                                                   |                                                          |
| `--color-surface`         | `#1B1710`                                                                                   |                                                          |
| `--color-raised`          | `#353025`                                                                                   |                                                          |
| `--color-text`            | `#FFF8E8`                                                                                   | 16.8:1, 12.3:1 raised                                    |
| `--color-text-muted`      | `#C9BFA9`                                                                                   | 9.7:1, 7.1:1 raised                                      |
| `--color-text-off`        | `#C9BFA9`                                                                                   | 7.1:1 raised                                             |
| `--color-outline`         | `#978C76`                                                                                   | 5.3:1, 3.9:1 raised                                      |
| `--color-focus`           | `#FFF8E8`                                                                                   |                                                          |
| `--color-action`          | `#FFC21F`                                                                                   |                                                          |
| `--color-action-hover`    | `#FFD256`                                                                                   |                                                          |
| `--color-action-active`   | `#E5AA08`                                                                                   |                                                          |
| `--color-on-action`       | `#1B1710`                                                                                   | 11.0:1, 8.5:1 pressed                                    |
| `--timer-color`           | `#1B1710`                                                                                   | 11.0:1 on the strip                                      |
| `--timer-color-near-end`  | `#FFC21F`                                                                                   | on its own dark box                                      |
| `--timer-words-near-end`  | `#1B1710`                                                                                   |                                                          |
| `--timer-fill`            | `#FFC21F`                                                                                   |                                                          |
| `--timer-fill-near-end`   | `#1B1710`                                                                                   |                                                          |
| `--timer-color-muted`     | `#4A3D1C`                                                                                   |                                                          |
| `--timer-color-off`       | `#4A3D1C`                                                                                   | 5.5:1 raised                                             |
| `--timer-raised`          | `#F0B10A`                                                                                   |                                                          |
| `--timer-pressed`         | `#E5AA08`                                                                                   |                                                          |
| `--timer-outline`         | `#6B5A2C`                                                                                   | 4.1:1                                                    |
| `--timer-action`          | `#1B1710`                                                                                   |                                                          |
| `--timer-action-hover`    | `#3A3322`                                                                                   |                                                          |
| `--timer-action-active`   | `#514730`                                                                                   |                                                          |
| `--timer-on-action`       | `#FFC21F`                                                                                   |                                                          |
| `--side-button-fill`      | `rgb(0 0 0 / 34%)`                                                                          |                                                          |
| `--side-button-outline`   | `transparent`                                                                               |                                                          |
| `--log-row-fill`          | `#353025`                                                                                   |                                                          |
| `--dialog-backdrop`       | `#1B1710`                                                                                   |                                                          |
| `--font-arabic`           | `"Alexandria Variable", "Segoe UI", Tahoma, sans-serif`                                     |                                                          |
| `--font-latin`            | `"Alexandria Variable", "Segoe UI", Tahoma, sans-serif`                                     |                                                          |
| `--font-digits`           | `"Alexandria Digits Variable", "Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif` | as in `refined`                                          |
| `--font-name-weight`      | `600`                                                                                       |                                                          |
| `--size-display-digits`   | `365px`                                                                                     | two digits keep 28 px on each side                       |
| `--name-lift`             | `12px`                                                                                      |                                                          |
| `--clock-size`            | `300px`                                                                                     |                                                          |
| `--clock-colon-lift`      | `11.5%`                                                                                     |                                                          |
| `--winner-size`           | `100px`                                                                                     |                                                          |
| `--winner-size-two-lines` | `70px`                                                                                      |                                                          |
| `--size-ladder-outline`   | `5px`                                                                                       |                                                          |
| `--timer-padding`         | `8px`                                                                                       |                                                          |
| `--size-key-outline`      | `1.5px`                                                                                     |                                                          |
| `--clock-radius`          | `56px`                                                                                      |                                                          |
| `--clock-radius-end`      | `0px`                                                                                       | it stands on the strip                                   |
| `--ladder-radius`         | `0.3125em`                                                                                  | 20 px on the display, 5 px on the desk                   |
| `--ladder-on`             | `board`                                                                                     |                                                          |
| `--winner-align`          | `end`                                                                                       | beside the label, as in `refined`                        |
| `--clock-fit`             | `stretch`                                                                                   |                                                          |
| `--clock-lead`            | `64px`                                                                                      | the halves meet over the sign                            |

| Token          | Signage                                                                                                                                                                                                                        | Use                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `--board-rows` | `[side-start header-start] 24px [label winner] 89.6px [name] 170px [banner-start] 112px [header-end score-start clock-start] 40px [banner-end] 320.4px [score-end badge] 152px [side-end] 4px [clock-end] 20px [ladder] 148px` | the side's color ends over the ladder, on a strip of the board's fill; the clock's block reaches 4 px into it, so no line shows |

**`dark`:** the values for all, as they stand above.

**`light`** (2026-12-23). On the display it looks as `dark` does: only the control window's colors differ.

| Token                    | Light     | Use                   |
| ------------------------ | --------- | --------------------- |
| `--color-surface`        | `#F3F5F8` |                       |
| `--color-raised`         | `#DFE4EA` |                       |
| `--color-text`           | `#14181D` | 16.3:1, 13.9:1 raised |
| `--color-text-muted`     | `#4A535E` | 7.2:1, 6.1:1 raised   |
| `--color-text-off`       | `#5C6570` | 4.6:1 raised          |
| `--color-outline`        | `#6B7480` | 4.3:1, 3.7:1 raised   |
| `--color-focus`          | `#14181D` |                       |
| `--color-action`         | `#14181D` |                       |
| `--color-action-hover`   | `#323A44` |                       |
| `--color-action-active`  | `#4A535E` |                       |
| `--color-on-action`      | `#FFFFFF` | 17.8:1, 7.8:1 pressed |
| `--timer-color`          | `#14181D` |                       |
| `--timer-color-near-end` | `#8A4B00` | 6.2:1                 |
| `--field-fill`           | `#FFFFFF` |                       |
| `--log-row-fill`         | `#DFE4EA` |                       |
| `--dialog-backdrop`      | `#F3F5F8` |                       |
| `--color-on-board`       | `#14181D` |                       |
| `--color-on-board-dim`   | `#4A535E` |                       |
| `--timer-words-near-end` | `#8A4B00` |                       |
| `--timer-color-muted`    | `#4A535E` |                       |
| `--timer-color-off`      | `#5C6570` |                       |
| `--timer-raised`         | `#DFE4EA` |                       |
| `--timer-pressed`        | `#F3F5F8` |                       |
| `--timer-outline`        | `#6B7480` |                       |
| `--timer-action`         | `#14181D` |                       |
| `--timer-action-hover`   | `#323A44` |                       |
| `--timer-action-active`  | `#4A535E` |                       |
| `--timer-on-action`      | `#FFFFFF` |                       |

**`mark`: the mark** (2026-12-23, approved by the owner as design C). Calm and formal: the score stands in the
athlete's own sign, a red circle or a blue square, on a pale board, and the clock between two lines.

| Token                     | Mark                                                                    | Use                                                                                     |
| ------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `--color-aka`             | `#AB1020`                                                               | white on it 7.4:1; on the board 5.6:1                                                   |
| `--color-ao`              | `#0B3F91`                                                               | 9.8:1; 7.5:1                                                                            |
| `--color-aka-dim`         | `#546165`                                                               | a lost side turns grey, the same for both: 4.9:1 on the board                           |
| `--color-ao-dim`          | `#546165`                                                               |                                                                                         |
| `--color-on-side-dim`     | `#FFFFFF`                                                               | 6.4:1                                                                                   |
| `--color-band`            | `#DBE2E0`                                                               | the clock has no block of its own to see: the board's fill                              |
| `--color-clock`           | `#17252A`                                                               | 12.0:1                                                                                  |
| `--color-near-end`        | `#8A4B00`                                                               | 5.2:1                                                                                   |
| `--color-band-near-end`   | `#DBE2E0`                                                               |                                                                                         |
| `--board-fill`            | `#DBE2E0`                                                               |                                                                                         |
| `--color-on-board`        | `#17252A`                                                               |                                                                                         |
| `--color-on-board-dim`    | `#46565B`                                                               | 5.8:1                                                                                   |
| `--ladder-aka`            | `#AB1020`                                                               |                                                                                         |
| `--ladder-ao`             | `#0B3F91`                                                               |                                                                                         |
| `--ladder-aka-dim`        | `#546165`                                                               |                                                                                         |
| `--ladder-ao-dim`         | `#546165`                                                               |                                                                                         |
| `--state-color`           | `#17252A`                                                               |                                                                                         |
| `--referee-fill`          | `#17252A`                                                               | a sign in ink, since there is no block for it to come out of                            |
| `--referee-color`         | `#FFFFFF`                                                               | 15.7:1                                                                                  |
| `--color-surface`         | `#EEF2F1`                                                               |                                                                                         |
| `--color-raised`          | `#D7DFDD`                                                               |                                                                                         |
| `--color-text`            | `#17252A`                                                               | 13.9:1, 11.6:1 raised                                                                   |
| `--color-text-muted`      | `#46565B`                                                               | 6.8:1, 5.6:1 raised                                                                     |
| `--color-text-off`        | `#546165`                                                               | 4.7:1 raised, 6.4:1 on a half's white                                                   |
| `--color-outline`         | `#66767B`                                                               | 4.2:1, 3.5:1 raised                                                                     |
| `--color-focus`           | `#17252A`                                                               |                                                                                         |
| `--color-action`          | `#17252A`                                                               |                                                                                         |
| `--color-action-hover`    | `#2C3F45`                                                               |                                                                                         |
| `--color-action-active`   | `#46565B`                                                               |                                                                                         |
| `--color-on-action`       | `#FFFFFF`                                                               | 15.7:1, 7.7:1 pressed                                                                   |
| `--timer-color`           | `#17252A`                                                               |                                                                                         |
| `--timer-color-near-end`  | `#8A4B00`                                                               | 6.0:1                                                                                   |
| `--timer-words-near-end`  | `#8A4B00`                                                               |                                                                                         |
| `--timer-color-muted`     | `#46565B`                                                               |                                                                                         |
| `--timer-color-off`       | `#546165`                                                               |                                                                                         |
| `--timer-raised`          | `#D7DFDD`                                                               |                                                                                         |
| `--timer-pressed`         | `#EEF2F1`                                                               |                                                                                         |
| `--timer-outline`         | `#66767B`                                                               |                                                                                         |
| `--timer-action`          | `#17252A`                                                               |                                                                                         |
| `--timer-action-hover`    | `#2C3F45`                                                               |                                                                                         |
| `--timer-action-active`   | `#46565B`                                                               |                                                                                         |
| `--timer-on-action`       | `#FFFFFF`                                                               |                                                                                         |
| `--field-fill`            | `#FFFFFF`                                                               |                                                                                         |
| `--log-row-fill`          | `#D7DFDD`                                                               |                                                                                         |
| `--dialog-backdrop`       | `#EEF2F1`                                                               |                                                                                         |
| `--font-arabic`           | `"Noto Naskh Arabic Centered Variable", "Segoe UI", Tahoma, sans-serif` | one font for both scripts                                                               |
| `--font-latin`            | `"Noto Naskh Arabic Centered Variable", "Segoe UI", Tahoma, sans-serif` |                                                                                         |
| `--font-digits`           | `"Noto Naskh Arabic Centered Variable", "Segoe UI", Tahoma, sans-serif` | every digit as wide as the next, Western and Eastern Arabic; its heaviest weight is 700 |
| `--font-meaning-weight`   | `600`                                                                   | a thin font: a step heavier than the mock-up's 400                                      |
| `--font-strong-weight`    | `700`                                                                   |                                                                                         |
| `--size-display-digits`   | `320px`                                                                 | 28 keeps 20 px and more to the circle, at its corners too                               |
| `--name-lift`             | `12px`                                                                  |                                                                                         |
| `--clock-size`            | `360px`                                                                 | `10:00` keeps 26 px on each side                                                        |
| `--winner-size`           | `100px`                                                                 |                                                                                         |
| `--winner-size-two-lines` | `70px`                                                                  |                                                                                         |
| `--size-ladder-outline`   | `5px`                                                                   |                                                                                         |
| `--size-senshu-badge`     | `100px`                                                                 |                                                                                         |
| `--notice-lead`           | `100px`                                                                 | as tall as the badge                                                                    |
| `--size-key-outline`      | `1.5px`                                                                 |                                                                                         |
| `--clock-radius`          | `0px`                                                                   |                                                                                         |
| `--clock-radius-end`      | `0px`                                                                   |                                                                                         |
| `--button-radius`         | `2px`                                                                   |                                                                                         |
| `--key-radius`            | `2px`                                                                   |                                                                                         |
| `--field-radius`          | `2px`                                                                   |                                                                                         |
| `--panel-radius`          | `2px`                                                                   |                                                                                         |
| `--preview-radius`        | `2px`                                                                   |                                                                                         |
| `--log-row-radius`        | `2px`                                                                   |                                                                                         |
| `--dialog-radius`         | `2px`                                                                   |                                                                                         |
| `--radius`                | `2px`                                                                   |                                                                                         |
| `--names-on`              | `board`                                                                 |                                                                                         |
| `--label-ink`             | `side`                                                                  |                                                                                         |
| `--senshu-on`             | `board`                                                                 |                                                                                         |
| `--ladder-on`             | `board`                                                                 |                                                                                         |
| `--side-shape-aka`        | `circle(50%)`                                                           | 470 px across                                                                           |
| `--side-shape-ao`         | `inset(20px)`                                                           | 430 px, so that both look the same size                                                 |
| `--winner-align`          | `end`                                                                   | beside the label, as in `refined`                                                       |
| `--clock-rule`            | `5px`                                                                   |                                                                                         |
| `--state-lift`            | `0px`                                                                   |                                                                                         |
| `--desk-side-on`          | `board`                                                                 | white halves under a header in the side's color                                         |

| Token            | Mark                                                                                                                                                                                                                           | Use                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `--board-rows`   | `[header-start] 24px [label winner] 89.6px [name] 162.4px [header-end banner-start] 32px [side-start score-start] 88px [clock-start] 22px [banner-end] 360px [side-end score-end] 16px [badge] 138px [clock-end ladder] 148px` | the sign is as tall as its columns are wide, and the banner ends over the digits in it |
| `--half-columns` | `48px [side-start score-start badge-start name-start winner-start] 470px [side-end score-end badge-end] 394px [name-end winner-end] 48px`                                                                                      | the sign at the outer edge, under the name's start                                     |

**`jersey`: shirt number** (2026-12-23, approved by the owner as design D). Loud and sporty: the scores are
the numbers on a sports shirt, and the clock hangs from the top edge.

| Token                     | Jersey                                                                                 | Use                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `--color-aka`             | `#D1001F`                                                                              | white on it 5.6:1                                                                       |
| `--color-ao`              | `#1237E0`                                                                              | white on it 7.9:1                                                                       |
| `--color-aka-dim`         | `#3A0B12`                                                                              |                                                                                         |
| `--color-ao-dim`          | `#10194D`                                                                              |                                                                                         |
| `--color-on-side-dim`     | `#C9C9D2`                                                                              | on the dim sides                                                                        |
| `--color-band`            | `#0C0C0E`                                                                              | the clock's block, the scores' outline and the buttons                                  |
| `--color-band-near-end`   | `#0C0C0E`                                                                              |                                                                                         |
| `--referee-fill`          | `#0C0C0E`                                                                              |                                                                                         |
| `--color-on-board-dim`    | `#C9C9D2`                                                                              |                                                                                         |
| `--ladder-aka`            | `#D1001F`                                                                              |                                                                                         |
| `--ladder-ao`             | `#1237E0`                                                                              |                                                                                         |
| `--ladder-aka-dim`        | `#3A0B12`                                                                              |                                                                                         |
| `--ladder-ao-dim`         | `#10194D`                                                                              |                                                                                         |
| `--color-surface`         | `#0C0C0E`                                                                              |                                                                                         |
| `--color-raised`          | `#2A2A30`                                                                              |                                                                                         |
| `--color-text-muted`      | `#C9C9D2`                                                                              | on the surface, and raised                                                              |
| `--color-text-off`        | `#C9C9D2`                                                                              |                                                                                         |
| `--color-outline`         | `#8F8F99`                                                                              |                                                                                         |
| `--color-action-hover`    | `#E2E2E6`                                                                              |                                                                                         |
| `--color-action-active`   | `#C9C9D2`                                                                              |                                                                                         |
| `--color-on-action`       | `#0C0C0E`                                                                              |                                                                                         |
| `--timer-color`           | `#0C0C0E`                                                                              |                                                                                         |
| `--timer-words-near-end`  | `#8A4B00`                                                                              |                                                                                         |
| `--timer-fill`            | `#FFFFFF`                                                                              | a white band, with black on it                                                          |
| `--timer-fill-near-end`   | `#0C0C0E`                                                                              | amber cannot be read on white, so the clock stands in a black box                       |
| `--timer-color-muted`     | `#4A4A52`                                                                              |                                                                                         |
| `--timer-color-off`       | `#4A4A52`                                                                              |                                                                                         |
| `--timer-raised`          | `#E2E2E6`                                                                              |                                                                                         |
| `--timer-pressed`         | `#C9C9D2`                                                                              |                                                                                         |
| `--timer-outline`         | `#6D6D77`                                                                              |                                                                                         |
| `--timer-action`          | `#0C0C0E`                                                                              |                                                                                         |
| `--timer-action-hover`    | `#33333B`                                                                              |                                                                                         |
| `--timer-action-active`   | `#4A4A52`                                                                              |                                                                                         |
| `--timer-on-action`       | `#FFFFFF`                                                                              |                                                                                         |
| `--side-button-fill`      | `#0C0C0E`                                                                              |                                                                                         |
| `--side-button-outline`   | `transparent`                                                                          |                                                                                         |
| `--log-row-fill`          | `#0C0C0E`                                                                              |                                                                                         |
| `--dialog-backdrop`       | `#0C0C0E`                                                                              |                                                                                         |
| `--font-arabic`           | `"Rubik Variable", "Segoe UI", Tahoma, sans-serif`                                     |                                                                                         |
| `--font-latin`            | `"Rubik Variable", "Segoe UI", Tahoma, sans-serif`                                     |                                                                                         |
| `--font-digits`           | `"Rubik Digits Variable", "Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif` | Rubik's Eastern Arabic digits differ in width, so Noto draws them, as in `refined`      |
| `--font-digits-weight`    | `900`                                                                                  |                                                                                         |
| `--font-senshu-weight`    | `900`                                                                                  |                                                                                         |
| `--font-label-weight`     | `800`                                                                                  |                                                                                         |
| `--font-name-weight`      | `800`                                                                                  |                                                                                         |
| `--size-display-digits`   | `500px`                                                                                | as large as the clock and a name of two lines leave; 28 is 732 px wide with its outline |
| `--name-lift`             | `8px`                                                                                  |                                                                                         |
| `--clock-size`            | `300px`                                                                                | the mock-up has 240                                                                     |
| `--clock-colon-lift`      | `6.6%`                                                                                 |                                                                                         |
| `--winner-size`           | `84px`                                                                                 | over the score, at the half's outer edge                                                |
| `--winner-size-two-lines` | `84px`                                                                                 |                                                                                         |
| `--size-clock-block`      | `816px`                                                                                | `10:00` keeps 33 px on each side                                                        |
| `--size-senshu-badge`     | `88px`                                                                                 | three rows stand beside the clock's block: label, badge, winner                         |
| `--timer-padding`         | `8px`                                                                                  |                                                                                         |
| `--clock-radius`          | `0px`                                                                                  | the block comes out of the edge                                                         |
| `--button-radius`         | `0px`                                                                                  | every box is square; only the clock's block has round corners                           |
| `--key-radius`            | `0px`                                                                                  |                                                                                         |
| `--field-radius`          | `0px`                                                                                  |                                                                                         |
| `--panel-radius`          | `0px`                                                                                  |                                                                                         |
| `--preview-radius`        | `0px`                                                                                  |                                                                                         |
| `--log-row-radius`        | `0px`                                                                                  |                                                                                         |
| `--dialog-radius`         | `0px`                                                                                  |                                                                                         |
| `--radius`                | `0px`                                                                                  |                                                                                         |
| `--winner-fills`          | `half`                                                                                 |                                                                                         |
| `--score-outline`         | `32px`                                                                                 | 16 px show outside the digits                                                           |
| `--clock-fit`             | `stretch`                                                                              |                                                                                         |
| `--clock-lead`            | `24px`                                                                                 | from the edge to the clock's row                                                        |
| `--notice-lead`           | `24px`                                                                                 | as `--clock-lead`: a lost connection is told beside the block, which does not grow up   |
| `--clock-height`          | `216px`                                                                                |                                                                                         |
| `--timer-bleed`           | `24px`                                                                                 | to the window's edges                                                                   |
| `--log-row-side`          | `55%`                                                                                  | a row in its side's color, darkened; one that was cancelled has none                    |
| `--banner-size`           | `84px`                                                                                 | the banner is 102 px tall here                                                          |
| `--size-side-total`       | `48px`                                                                                 |                                                                                         |
| `--score-grows-from`      | `100%`                                                                                 | away from the name                                                                      |
| `--winner-grows-from`     | `100%`                                                                                 | the name keeps clear of the ladder and the word of the badge                            |
| `--clock-hangs-from`      | `top`                                                                                  |                                                                                         |

| Token            | Jersey                                                                                                                                                                                                                      | Use                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `--board-rows`   | `[side-start header-start] 16px [label] 8px [clock-start] 94px [badge] 124px [winner banner-start] 102px [clock-end banner-end] 8px [score-start] 398px [score-end] 12px [name] 170px [header-end ladder] 148px [side-end]` | the clock's block, the scores, the names and the ladders, from top to bottom                                |
| `--half-columns` | `[side-start score-start] 48px [name-start winner-start badge-start] 372px [badge-end] 492px [name-end winner-end] 48px [side-end score-end]`                                                                               | a score in the middle of its half; the badge's columns are as wide as it is, so it stands at the outer edge |

**`belt`: the belt** (2026-12-23, approved by the owner as design E). A red and a blue belt meet at a black knot,
which is the clock, on a mat's green. The names and the ladders are on the mat.

| Token                   | Belt                                                                                   | Use                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `--color-aka`           | `#B3121D`                                                                              | white on it 6.9:1; its mark on the mat 4.4:1                                          |
| `--color-ao`            | `#123C9C`                                                                              | 9.8:1; 6.1:1                                                                          |
| `--color-aka-dim`       | `#5E2A2C`                                                                              | the belt washed out                                                                   |
| `--color-ao-dim`        | `#2C3A57`                                                                              |                                                                                       |
| `--color-on-side-dim`   | `#D9D9D0`                                                                              | 8.0:1 at the least                                                                    |
| `--color-band`          | `#14150F`                                                                              | the knot                                                                              |
| `--color-band-near-end` | `#14150F`                                                                              |                                                                                       |
| `--referee-fill`        | `#14150F`                                                                              | comes out of the knot                                                                 |
| `--board-fill`          | `#C5D2A8`                                                                              | the mat                                                                               |
| `--color-on-board`      | `#1A2114`                                                                              | 10.4:1                                                                                |
| `--color-on-board-dim`  | `#1A2114`                                                                              | the lost side's belt and mark dim, its name does not                                  |
| `--ladder-aka`          | `#A80F19`                                                                              | a step darker than the belt's red, which is 4.4:1 here: 4.8:1                         |
| `--ladder-ao`           | `#123C9C`                                                                              | 6.1:1                                                                                 |
| `--ladder-aka-dim`      | `#A80F19`                                                                              | the ladders are on the mat, so a lost bout does not dim them                          |
| `--ladder-ao-dim`       | `#123C9C`                                                                              |                                                                                       |
| `--color-surface`       | `#D9E2C6`                                                                              |                                                                                       |
| `--color-raised`        | `#C0CDA2`                                                                              |                                                                                       |
| `--color-text`          | `#1A2114`                                                                              | 12.3:1, 9.8:1 raised                                                                  |
| `--color-text-muted`    | `#414B33`                                                                              | 6.9:1, 5.5:1 raised                                                                   |
| `--color-text-off`      | `#414B33`                                                                              | 5.5:1 raised                                                                          |
| `--color-outline`       | `#5F6B4C`                                                                              | 4.2:1, 3.4:1 raised                                                                   |
| `--color-focus`         | `#1A2114`                                                                              |                                                                                       |
| `--color-action`        | `#1A2114`                                                                              |                                                                                       |
| `--color-action-hover`  | `#343D2B`                                                                              |                                                                                       |
| `--color-action-active` | `#48523C`                                                                              |                                                                                       |
| `--color-on-action`     | `#FFFFFF`                                                                              | 16.5:1, 8.2:1 pressed                                                                 |
| `--timer-fill`          | `#14150F`                                                                              | the knot's cloth                                                                      |
| `--timer-color-muted`   | `#CFD3C4`                                                                              | 12.0:1                                                                                |
| `--timer-color-off`     | `#CFD3C4`                                                                              | 8.0:1 raised                                                                          |
| `--timer-raised`        | `#34372B`                                                                              |                                                                                       |
| `--timer-pressed`       | `#48523C`                                                                              |                                                                                       |
| `--timer-outline`       | `#9AA08A`                                                                              | 6.8:1, 4.5:1 raised                                                                   |
| `--timer-action-hover`  | `#E2E4DA`                                                                              |                                                                                       |
| `--timer-action-active` | `#CFD3C4`                                                                              |                                                                                       |
| `--timer-on-action`     | `#14150F`                                                                              |                                                                                       |
| `--field-fill`          | `#FFFFFF`                                                                              |                                                                                       |
| `--side-button-fill`    | `rgb(0 0 0 / 34%)`                                                                     |                                                                                       |
| `--side-button-outline` | `transparent`                                                                          |                                                                                       |
| `--log-row-fill`        | `#C0CDA2`                                                                              |                                                                                       |
| `--dialog-backdrop`     | `#D9E2C6`                                                                              |                                                                                       |
| `--font-arabic`         | `"Cairo Variable", "Segoe UI", Tahoma, sans-serif`                                     | one font for both scripts                                                             |
| `--font-latin`          | `"Cairo Variable", "Segoe UI", Tahoma, sans-serif`                                     |                                                                                       |
| `--font-digits`         | `"Cairo Digits Variable", "Noto Sans Arabic Variable", "Segoe UI", Tahoma, sans-serif` | the first has no Eastern Arabic digits, whose widths differ, so the second draws them |
| `--font-digits-weight`  | `900`                                                                                  |                                                                                       |
| `--font-senshu-weight`  | `900`                                                                                  |                                                                                       |
| `--font-name-weight`    | `800`                                                                                  |                                                                                       |
| `--name-lift`           | `8px`                                                                                  | clear of the event banner                                                             |
| `--clock-colon-lift`    | `10.5%`                                                                                |                                                                                       |
| `--winner-size`         | `100px`                                                                                |                                                                                       |
| `--size-clock-block`    | `760px`                                                                                | the knot                                                                              |
| `--size-ladder-outline` | `5px`                                                                                  |                                                                                       |
| `--size-senshu-badge`   | `96px`                                                                                 | inside the belt                                                                       |
| `--timer-padding`       | `8px`                                                                                  |                                                                                       |
| `--size-key-outline`    | `1.5px`                                                                                |                                                                                       |
| `--clock-radius`        | `56px`                                                                                 |                                                                                       |
| `--clock-radius-end`    | `56px`                                                                                 |                                                                                       |
| `--ladder-radius`       | `0.21875em`                                                                            | 14 px on the display, 3.5 px on the desk                                              |
| `--button-radius`       | `8px`                                                                                  |                                                                                       |
| `--field-radius`        | `8px`                                                                                  |                                                                                       |
| `--panel-radius`        | `8px`                                                                                  |                                                                                       |
| `--preview-radius`      | `8px`                                                                                  |                                                                                       |
| `--log-row-radius`      | `8px`                                                                                  |                                                                                       |
| `--dialog-radius`       | `8px`                                                                                  |                                                                                       |
| `--radius`              | `8px`                                                                                  |                                                                                       |
| `--names-on`            | `board`                                                                                |                                                                                       |
| `--ladder-on`           | `board`                                                                                |                                                                                       |
| `--winner-align`        | `end`                                                                                  | beside the label, as in `refined`                                                     |
| `--clock-fit`           | `stretch`                                                                              |                                                                                       |
| `--clock-lead`          | `64px`                                                                                 | the knot is taller than the belts                                                     |
| `--clock-height`        | `386px`                                                                                |                                                                                       |
| `--state-lift`          | `64px`                                                                                 | two lines stay over the stitches                                                      |
| `--notice-lead`         | `64px`                                                                                 | as the lead: the knot does not grow, and covers no name                               |
| `--notice-inset`        | `24px`                                                                                 | under the stitches                                                                    |

| Token               | Belt                                                                                                                                                                                                                                                                                             | Use                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `--side-stitching`  | `linear-gradient( transparent 22px, rgb(255 255 255 / 28%) 0 25px, transparent 0 38px, rgb(255 255 255 / 28%) 0 41px, transparent 0 calc(100% - 41px), rgb(255 255 255 / 28%) 0 calc(100% - 38px), transparent 0 calc(100% - 25px), rgb(255 255 255 / 28%) 0 calc(100% - 22px), transparent 0 )` | two lines along each edge of the belt         |
| `--clock-stitching` | `3px dashed rgb(255 255 255 / 30%)`                                                                                                                                                                                                                                                              | a line inside the edge of the knot            |
| `--panel-stitching` | `linear-gradient( transparent 6px, rgb(255 255 255 / 30%) 0 8px, transparent 0 11px, rgb(255 255 255 / 30%) 0 13px, transparent 0 )`                                                                                                                                                             | two lines along the top of a half on the desk |

| Token          | Belt                                                                                                                                                                                                                                                | Use                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `--board-rows` | `[header-start] 8px [winner] 8px [label] 83px [name] 163px [banner-start] 46px [side-start] 12px [header-end] 16px [score-start clock-start] 68px [banner-end] 261px [badge] 57px [score-end] 86px [side-end] 36px [clock-end] 88px [ladder] 148px` | the belt is 500 px tall, the knot 36 px taller at each end; the winner's color reaches 12 px into the belt, over no stitch |

**Settings: changed at run time, not CSS.** App settings with their defaults.

| Setting           | Default                                      | Options                                                                                        |
| ----------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Near-end warning  | 15 s                                         | configurable                                                                                   |
| Sides             | AO left, AKA right                           | swap in setup, to match the mat                                                                |
| Language          | Arabic                                       | English                                                                                        |
| Theme             | refined                                      | signage, dark, light, mark, jersey, belt; the control window                                   |
| Display's theme   | refined                                      | the same; only an Admin sees and changes it                                                    |
| Corners           | rounded                                      | square; both windows                                                                           |
| Scoreboard digits | Western (0-9)                                | Eastern Arabic (٠-٩)                                                                           |
| Sound             | off until "enable sound" is clicked in setup | buzzer 500 to 1500 Hz: one short burst at the warning, two at time up; not built for the pilot |

All but sound are chosen in the control window's settings view, which every role has, and each
applies at once. The near-end warning is a whole number of seconds from 1 to 600, applied on
Enter or on leaving the field, so a half-typed number never reaches the display. The language
also switches on the sign-in page. (2026-12-22)

## [texts] Texts

The UI languages and the wording of labels, messages and errors.

- **Arabic is supported.** (2026-11-30)
- **Languages: English and Arabic.** Go-live is in Arabic: Arabic is the default, English
  switchable. (2026-12-05)
- **Library: i18next with react-i18next.** Plurals (Arabic has six forms) and switching `dir`
  at runtime. Every label comes from the translation files, none hard-coded. (2026-12-05)
- **Digits are a setting:** Western (0-9) by default on the scoreboard, Eastern Arabic (٠-٩)
  available, through `Intl.NumberFormat` (`ar-u-nu-latn`, `ar-u-nu-arab`). (2026-12-05)
- **Warning and penalty terms (current WKF):** CHUI (up to the backend's `chuiLimit`), HANSOKU
  CHUI, then the penalties HANSOKU and SHIKKAKU, as in the rules scaffold and the backend.
  (2026-12-05)
- **Kumite terms in Japanese with a translation:** Japanese and Arabic in Arabic mode,
  Japanese and English in English mode. (2026-12-05) On the display, where nothing goes under
  64 px, the Japanese term alone is enough where both do not fit. (2026-12-21)

**Wording rules** (2026-12-21). The owner delegated the wording: agents draft each text by these
rules and use it, and he corrects it later.

- **Arabic:** Modern Standard, short and gender neutral. A button is a verbal noun ("بدء",
  "إيقاف", "تراجع", "حفظ", "حذف", "تسجيل الدخول"), never an imperative, which addresses one
  gender.
- **English:** short imperatives in sentence case.
- **An error** says what happened and what to do next, with no blame and no codes.
- **A confirmation** names the thing: "إنهاء المباراة؟".

**Terms** (2026-12-21), in `src/app/locales/` under `terms`: the Japanese in `terms.japanese`,
the translation in `terms.meaning`.

| Term         | Arabic               | English                          |
| ------------ | -------------------- | -------------------------------- |
| AKA          | الأحمر               | Red                              |
| AO           | الأزرق               | Blue                             |
| Yuko         | نقطة                 | 1 point                          |
| Waza-ari     | نقطتان               | 2 points                         |
| Ippon        | ثلاث نقاط            | 3 points                         |
| Senshu       | أفضلية النقطة الأولى | First point advantage            |
| Chui         | إنذار                | Warning                          |
| Hansoku Chui | إنذار أخير           | Final warning                    |
| Hansoku      | استبعاد من المباراة  | Disqualified from the bout       |
| Shikkaku     | استبعاد من البطولة   | Disqualified from the tournament |
| Hajime       | بدء                  | Begin                            |
| Yame         | توقف                 | Stop                             |
| Hantei       | قرار الحكام          | Judges' decision                 |
| Kiken        | انسحاب               | Withdrawal                       |
| Hikiwake     | تعادل                | Draw                             |
| Bout         | مباراة               | Bout                             |
| Athlete      | لاعب                 | Athlete                          |
| Referee      | حكم                  | Referee                          |
| Scorekeeper  | مسجّل النقاط          | Scorekeeper                      |
| Admin        | المشرف               | Admin                            |
| Winner       | الفائز               | Winner                           |
| Disqualified | مستبعَد               | Disqualified                     |
| Withdrawn    | منسحب                | Withdrew                         |

Roles on the panel (2026-12-22), under `setup.bouts.roles`: Referee حكم الساحة, Judge قاضٍ, Kansa
مراقب المباراة (Kansa), Video review judge حكم مراجعة الفيديو.

**The scoring view's words** (2026-12-22) are under `scoringDesk`: its states, buttons, questions, and
one sentence for each reason nothing was recorded and each warning of the backend. Reopening a bout is
إعادة فتح المباراة, Reopen the bout, with its sentences under `scoringDesk.reopen`.

**Words the owner's feedback adds** (2026-12-23), drafted by the wording rules, under `scoringDesk`:

| Word                                 | Arabic                                | English                                    |
| ------------------------------------ | ------------------------------------- | ------------------------------------------ |
| Adding time (`clock.add`)            | إضافة وقت                             | Add time                                   |
| An athlete's log (`log.title`)       | سجل {{side}}                          | Log of {{side}}                            |
| Who wins (`won`)                     | يفوز {{winner}}                       | {{winner}} wins                            |
| Over a suggestion (`suggested`)      | اقتراح النظام، والقرار للحكام         | Suggested. The officials decide.           |
| Out by HANSOKU (`lost.hansoku`)      | استبعاد {{loser}} من المباراة         | {{loser}} disqualified from the bout       |
| Out by SHIKKAKU (`lost.shikkaku`)    | استبعاد {{loser}} من البطولة          | {{loser}} disqualified from the tournament |
| Withdrawn (`lost.kiken`)             | انسحاب {{loser}}                      | {{loser}} withdrew                         |
| A lead (`notice.leads`), a plural    | {{winner}} متقدم بفارق {{count}} نقاط | {{winner}} leads by {{count}} points       |
| What to do then (`notice.stopClock`) | يلزم إيقاف الساعة.                    | Stop the clock.                            |

**Words the bout's length adds** (2026-12-22), drafted by the wording rules, under `setup.bouts`:

| Word                          | Arabic       | English     |
| ----------------------------- | ------------ | ----------- |
| The choice (`length`)         | مدة المباراة | Bout length |
| The default (`lengthDefault`) | الافتراضية   | Default     |

The sentences beside them (`lengthsLater`, `lengthNotSet`, `lengthNotSaved`, `lengthTooLate`,
`lengthStillNotSet`, `lengthsUnread`, `startedBeforeLength`, `unavailableLength`) are in `src/app/locales/`.

**Words the display adds** (2026-12-22), drafted by the wording rules: the first four under
`terms.meaning`, the rest under `scoreboard`.

| Word                      | Arabic          | English           |
| ------------------------- | --------------- | ----------------- |
| Hansoku, Shikkaku, short  | استبعاد         | Disqualification  |
| Won by `LEAD`             | بفارق النقاط    | By points lead    |
| Won by `POINTS`           | بالنقاط         | On points         |
| `DOUBLE_DISQUALIFICATION` | استبعاد الطرفين | Both disqualified |
| Paused                    | إيقاف مؤقت      | Paused            |
| Time up                   | انتهى الوقت     | Time up           |
| Voided                    | أُلغيت المباراة  | Bout voided       |
| Connection lost           | انقطع الاتصال   | Connection lost   |
| The window's title        | لوحة النتائج    | Scoreboard        |

- A win by most `IPPON` or `WAZA_ARI` shows the Japanese term alone: the translation in the table
  above names one score, not the reason.

- **The point words are fixed, the points are not.** They match the backend's defaults (1, 2 and
  3), which its configuration can change. A number on screen comes from `settings.pointValues`,
  never from the word.
- "SENSHU" on the badge is the term in capitals: capitals are styling, not another text.

## [animations] Animations

Motion and feedback: when something moves, flashes or sounds, and why.

- **Simple feedback in CSS keyframes:** score flash, clock pulse, foul shake. Animate only
  `transform` and `opacity`. (2026-12-05)
- **Event overlays in Motion** (`AnimatePresence`): point, foul, Hajime, Yame, entering and
  leaving. Loaded lazily where possible. (2026-12-05)
- **Winner animation built with Motion** for the pilot, no extra dependency. A designed Lottie
  animation stays an option later. (2026-12-05)
- **Sound through the Web Audio API**, no library, played from the control window after the
  scorekeeper's first click (browsers block sound before one). (2026-12-05)
- Under right-to-left, horizontal motion flips direction. (2026-12-05)
- **The clock is central.** A point, a foul or the winner is noticed in its turn: one event
  at a time holds attention, none competes with another. (2026-12-05)
- **Timing and placement** (2026-12-05, from research, accepted): 100 to 500 ms of motion,
  then a banner of about 2.5 s; next to the clock, never covering the clock or the scores. The
  state updates at once; the animation plays around it. At most 3 flashes a second; the winner
  pulse 1 Hz or slower. Any motion from 100 to 500 ms needs no sign-off; one outside it does.
  (2026-12-21)
- **`prefers-reduced-motion`: a color hold instead of movement** (2026-12-05), 1000 ms for a score
  or a foul: long enough to notice, one change, no flash. The banner keeps its 2500 ms.
  (2026-12-21)
- **No sound for the pilot:** there is no speaker and the laptop is on silent, so every cue is
  visual. The sound decisions below stand for later. (2026-12-21)
- **Sound: clock sounds only:** a near-end warning and a time-up signal. (2026-12-05)
- **The sound itself:** a rich buzzer at 500 to 1500 Hz, not a shrill beep; every sound has a
  visual change; an "enable sound" click in setup. Loud enough for a hall needs a powered
  speaker.
- **The warning is at 15 seconds to go,** per the WKF rulebook (Article 5: one short buzzer
  burst at 15 seconds, two short bursts at time up), and configurable, not fixed in code.
  His words: "15 seconds per the rulebook, keep it configurable." (2026-12-05)
- **Event banner** (2026-12-05): the athlete's color with white text; Hajime and Yame on the
  near-black band.
- **What moves, and where** (2026-12-22, proposed and built in issue #23), in the display window
  only; the control window's thumbnail stays still:
  - **An athlete's banner,** for a score, a foul or Senshu given: a bar in the row over the scores,
    from the athlete's own edge of the stage to the far end of the clock's block, edged in the
    clock's near-black. It comes in from that edge, so side, color and marker all say who. It holds
    the marker, the Japanese term at 110 px and the translation at 64 px; a disqualification takes
    the short translation.
  - **Hajime and Yame** rise out of the clock's block, which grows up into the same row. Every start
    of the clock is Hajime, a resumed bout included.
  - **Where it happened:** the score grows by 15 % and settles as it fades up, the ladder shakes,
    the Senshu badge grows in, or shrinks away when withdrawn.
  - **Two events close together** take turns on the banner, in order: each is sure of 1000 ms, and
    the last has its 2500 ms. A newer Hajime or Yame replaces the older one at once. The board
    itself never waits.
  - **A cancelled score or foul** leaves the banner and the queue at once; only the number changes.
  - **Near the end** the clock beats once; **at time up** it flashes twice, as the rulebook's one
    buzzer burst and two.
  - **The winner,** on approval only: the word comes in from the winner's edge, then the name and the
    word beat three times at 1 Hz, by 5 %, and rest. With no winner, the reason under the clock beats.
    A bout reopened loses the winner at once and replays nothing.
  - **Nothing replays:** what is on record when the window opens is only shown.
- **Right to left** (2026-12-22): motion that belongs to an athlete follows the mat, as the sides do.
  The foul's shake belongs to neither side, so its first swing flips with the language.
- **Under reduced motion** (2026-12-22) the score, or the ladder, is inverted for its 1000 ms: white
  behind, the side's color on it. The banner appears in place. Windows' own "Animation effects"
  setting, when off, is reduced motion.
- **Easing** (2026-12-05): ease-out when something enters, ease-in when it leaves. Durations
  and easing are in `[tokens]`. His words: "I agree with your recommendations."

## [open] Open questions

- Check the digits (1/7, 3/8, 6/9, the colon) on the real screen at distance.
