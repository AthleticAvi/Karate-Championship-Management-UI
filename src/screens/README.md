# Screens

The inbound gateway: what each window shows and what its user does there.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts

## [purpose] Purpose

Turns the user's actions into calls on business and data, and renders what data holds. One
folder per window: `control/` for the scorekeeper or admin, `display/` for the audience; and
`shared/` for what both use. A screen decides nothing: a rule it needs lives in business (review-only).

## [owns] Owns

- `control/ControlWindow.tsx`: the control window: `SignIn` until someone is signed in, then
  `ControlFrame` around the current view. The views themselves are empty so far.
- `control/SettingsView.tsx`: the run-time settings, for every role. Each choice applies as it is
  made.
- `control/ControlFrame.tsx`: the bar with the views, the account and signing out, over the view.
- The control window's shared parts, used by every view rather than styled again:
  - `control/Button.tsx`: `look` is `primary`, for a view's one main action, or `quiet`. While its
    own action is pending, give it `aria-disabled` and ignore the press: `disabled` drops the
    keyboard focus.
  - `control/TextField.tsx`: a labelled input with the problem of its value.
  - `control/ChoiceGroup.tsx`: one of a few options, as native radio buttons.
  - `control/ProblemNotice.tsx`: what went wrong and what to do next, read out as it appears.
  - `control/AlertMark.tsx`: the mark that says problem without color.
- `display/DisplayWindow.tsx`: the display window: the scoreboard, edge to edge.
- `shared/`: components and hooks both windows use.
  - `shared/Scoreboard.tsx`: what the audience sees, for the game it is given or idle. It fills the
    box it is put in, whatever its size, so a thumbnail is a smaller box.
  - `shared/Stage.tsx`: the 1920 x 1080 stage, scaled by its box.
  - `shared/SidePanel.tsx`, `shared/ClockBlock.tsx`, `shared/IdleBoard.tsx`: the board's parts, in
    the grid of `Scoreboard.module.css`.
  - `shared/SideMarker.tsx`, `shared/Term.tsx`, `shared/digits.ts`: a side's shape, a text in the
    font of its own script (`:dir()`, which needs the build target in `vite.config.ts`), and a number in the digits the settings ask for.

## [contract] Contract

- Offers: one component per window, which `src/app/App.tsx` routes to.
- Requires: what reaches the backend comes in from `src/app/`, typed with business types. A
  screen never imports a gateway.
- `ControlWindow` takes the session store, `signIn` and `signOut` as props from
  `src/app/controlSession.ts`. It never sees the credentials again once it has handed them over.
- Reads a store from `src/data/` with `useSyncExternalStore`, never by copying it into
  state in an Effect: see `[state]` in
  `context/workflow/web-frameworks/react/design/layers.md`.

## [may-call] May call

`business`, `data`, and the packages `react`, `react-router`, `motion` and
`react-i18next`. A window uses its own files and `shared/`, never the other window; `shared/`
uses its own files only. An integration test may also call the packages and support that `[may-call]`
in `src/app/README.md` names. Checked by the `allowed` rules in `.dependency-cruiser.js`, run by
`npm run arch`. A UI library a later issue approves gets its own row there and here.

## [facts] Facts

- Texts, colors, typography and animation come from the engineer's design; what may be drafted,
  and how, is `CLAUDE.md` hard rule 14.
- **Styles are CSS Modules** next to the component, `<Name>.module.css`, imported as the default
  export: `classes.camelCase` for a kebab-case class. They use the theme's names from
  `src/app/theme.css` through `var()`, never a design-system name (review-only). `npm run
lint:css` fails a physical property, value or unit, a raw color, an absolute or font-relative
  length (`px`, `rem`, `em`, `ch` and the like), and a class that is not kebab-case. A percentage,
  `fr` and viewport units such as `dvb` pass. A size with no theme name needs a new token, not a
  literal. A raw duration passes (review-only). A `composes` across the two windows passes the
  architecture test unseen (review-only).
- **Every label from `t()`:** `const { t } = useTranslation()`, keys typed from the Arabic texts
  in `src/app/locales/`. `npm run lint` fails a literal in JSX text, in a label attribute of a DOM
  or SVG element, and in any prop of a component but those `unreadProps` in `eslint.config.js`
  names (`className`, `to`, `path`, Motion's and the like). A new prop that holds a key or an
  option is typed as a union of literals, which passes, or added there. A literal built outside
  JSX, such as a label map, passes (review-only).
- **The role decides the views:** `controlViews` in `src/business/session.ts`. Add a view there, its
  label under `control.views` in the texts, and its component in `ControlWindow.tsx`.
- **A field in Latin letters takes `dir="ltr"`,** so it reads right under Arabic: a username is
  `[A-Za-z0-9._-]`, 1 to 64 characters, in the backend's spec.
- **Forms use `noValidate`** and show their own messages: the browser's follow the browser's
  language, not the app's.
- **Motion through `m` only:** `import * as m from "motion/react-m"`, inside the app's
  `LazyMotion`. Checked by `no-restricted-imports` in `eslint.config.js`.
- **A row of the board has its height whether or not anything is in it** (`Scoreboard.module.css`),
  so no value moves another. Add to a row that is there; a new row changes every position.
- **A half sets `--field` and `--ink`,** its color and what is drawn on it, and its parts use only
  those: winning swaps them in the header, losing points both at the dim colors.
- **The settings come in as one prop,** `Settings` from `src/business/settings.ts`, and the control
  window changes them through `onSettingsChange`. A language change is that too, never
  `i18n.changeLanguage`: the other window follows the setting.
- The control window tells the display window which game to show, over a `BroadcastChannel`:
  `[stack]` in `README.md`.
