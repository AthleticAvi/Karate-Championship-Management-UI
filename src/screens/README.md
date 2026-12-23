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
  `ControlFrame` around the current view.
- `control/Scoring.tsx`: the scoring view: `BoutList` to choose from, then the chosen bout's
  `ScoringDesk`.
- `control/scoring/`: the bout being scored. `ScoringDesk.tsx` lays out `TimerStrip.tsx`, a
  `SideDesk.tsx` on each side of the preview, `AddTime.tsx` under it, and at the foot `Notice.tsx`
  between the two athletes' `EventLog.tsx`, and opens the
  questions, `EndDialog.tsx`, `SetTimeDialog.tsx` and `ReasonDialog.tsx` (voiding and reopening), in `Dialog.tsx`. `ports.ts`
  types the bout it is given.
  - `PressButton.tsx`: a button that does what a key does, with the key drawn on it.
  - `ResultCard.tsx`: the suggested result, in the place of `Notice.tsx` when there is nothing else to
    tell.
  - `EntryTerm.tsx`: the term an entry goes by, in the log and on the undo.
  - `LostKeys.tsx`: the white frame that says the keys go to another window, on the view and on a
    question over it. It lies in the padding around them, so it covers no button and moves nothing.
  - `useScoringKeys.tsx`: the keyboard map. `useAskedText.tsx`: how a message names what was done.
- `control/setup/`: the admin's view. `Setup.tsx` holds its four sections and locks them while a bout
  is in progress. `PeopleSetup.tsx` is both the athletes and the referees, `BoutSetup.tsx` the bouts,
  `AccountSetup.tsx` the accounts. `ports.ts` types the calls they need.
- `control/SettingsView.tsx`: the run-time settings, for every role, and the display's theme for an Admin
  only (`mayChooseDisplayTheme`). Each choice applies as it is made.
- `control/ControlFrame.tsx`: the bar with the views, the account and signing out, over the view.
- The control window's shared parts, used by every view rather than styled again:
  - `control/Button.tsx`: `look` is `primary`, for a view's one main action, or `quiet`. While its
    own action is pending, give it `aria-disabled` and ignore the press: `disabled` drops the
    keyboard focus.
  - `control/TextField.tsx`: a labelled input with the problem of its value.
  - `control/ChoiceGroup.tsx`: one of a few options, as native radio buttons.
  - `control/ProblemNotice.tsx`: what went wrong and what to do next, read out as it appears.
  - `control/AlertMark.tsx`: the mark that says problem without color.
  - `control/SelectField.tsx`: a labelled choice of one from a few. It draws its own arrow: the
    browser's sits against the edge whatever the padding.
  - `control/UndoMark.tsx`: the arrow beside the word undo.
  - `control/ViewNav.tsx`: the buttons that switch between views.
  - `control/Listed.tsx`: a list from `data`, or that it is loading, failed, old or empty.
  - `control/BoutList.tsx` and `control/BoutSides.tsx`: the bouts, and one bout's two athletes.
  - `control/setup/PersonPicker.tsx`: finds one person by name from the keyboard.
- `display/DisplayWindow.tsx`: the display window: the scoreboard, edge to edge.
- `shared/`: components and hooks both windows use.
  - `shared/Scoreboard.tsx`: what the audience sees, for the game it is given or idle. It fills the
    box it is put in, whatever its size, so a thumbnail is a smaller box.
    Given `cues` it animates them; without, it stays still, as a thumbnail must.
  - `shared/EventBanner.tsx`: the banner that names what just happened. `shared/SenshuBadge.tsx`
    and `shared/beat.ts`: the other parts that move with Motion.
  - `shared/motionTokens.ts`: the theme's durations and easings as Motion takes them.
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
- **The chosen bout is `setup.chosenBout`,** a store in `src/data/`, never a view's state.
  `src/app/controlScoring.ts` opens the live game with it; whoever moves to another bout calls `choose` or
  `clear`. Its contract is in `[contract]` of `src/data/README.md`.
- `setup`, a `ControlSetup` from `src/app/controlSetup.ts`, brings the lists and the calls. A view
  reloads its lists as it is shown, which is also how a renamed athlete reaches it: a rename is not
  pushed.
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
  `src/app/theme.css` through `var()`, never a design-system name: `npm run check:theme` fails on a
  name that neither the theme nor a component declares. `npm run
lint:css` fails a physical property, value or unit, a raw color, an absolute or font-relative
  length (`px`, `rem`, `em`, `ch` and the like), and a class that is not kebab-case. A percentage,
  `fr` and viewport units such as `dvb` pass. A size with no theme name needs a new token, not a
  literal. A raw duration passes (review-only). A `composes` across the two windows passes the
  architecture test unseen (review-only).
- **No component asks which theme or corners are on.** It draws with names, and one whose value differs
  for that component alone has a name of its own, such as `--log-row-fill` or `--button-radius`.
  A color on a side's color is not the surface's: a side sets `--color-focus` for what is on it, and
  the bout form's `--color-outline` too.
- **The board always has the display's theme:** `Stage.tsx` sets it on its own box. Another theme is a new
  board (`key` in `Scoreboard.tsx`), so a name is measured again in the new font.
- **The parts of the board go by named lines,** `--board-rows` and `--half-columns`, never by a number: a
  theme gives the lines ("The board's arrangement" in `[tokens]` of `README.md`). The right half runs the
  other way (`direction`), so one list of columns serves both. It takes the rows anew instead of as a
  subgrid: in a subgrid that runs the other way, Edge turns the names of the rows upside down too.
- **What a part stands on is asked of the theme's own names,** with a style query such as
  `@container style(--ladder-on: board)`: on the side's color, or on the board's own fill. A misspelled
  name there matches nothing, and only a test tells.
- **The side's color is a box of its own** (`::before` of the half), so a theme can make it a band or a
  shape. The half itself has no background: a test that looks for what is behind a text must ask it.
- **`isolation`, or a `z-index`, on a half changes how Edge draws every letter in the preview,** by a
  shade: found by `npm run looks`.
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
- **A hidden view stays mounted,** in React's `Activity`, so a half-typed form and a bout's panel are
  there on return. Its Effects stop and run again, which is what reloads its lists. Its texts are
  still in the DOM: a test finds what is visible by role, not by text or label. The lock hides the
  sections the same way, so what was set up is there when the bout ends.
- **One edit at a time:** while one is being saved, no other opens and it cannot be cancelled.
- **A new bout's length takes a second write,** after it is created. When that fails the bout
  exists at the default length, so `BoutSetup` keeps a notice for it until the length is set or
  discarded. The notice lives in the view: a reload or signing out loses it.
- **The offered lengths are the newest bout's,** so with no bout yet only the default is offered.
  A read that failed says so and offers to read again.
- **An edit writes the length only if it was picked,** even back to the one first shown: a save
  whose answer was lost may have changed it.
- **A bout that has started is not edited here,** though the backend would take the change with a
  warning: `boutOf` in `src/business/bout.ts` refuses it, read again just before the save.
- **Every press goes through `bout.press`,** from a key or a `PressButton`: it is queued, decided and
  answered in `src/business/recordActions.ts`. A button that is off stays clickable and says why.
- **Space works the clock, never the focused button too:** the listener on `window` prevents the
  default of every key in the map, and of a repeated Enter. Checked in `scoring.int.test.tsx`.
- **A click with `detail` over 1 is the rest of a double click** and is left out without a word: the first
  click has the message. The keyboard's clicks have 0.
- **The desk's parts are drawn left to right:** put a text of its own direction in `bdi`, or its
  full stop lands on the wrong side.
- **The preview is an item of the desk's own grid,** not of a grid within it: there Edge left the
  stage at the scale of an earlier size. Checked in `scoring.int.test.tsx`.
- **The scoring view is not left while the clock runs,** since the keys work there only.
- **A Hook's file is `.tsx`,** as a component's: only the integration suite can run it, and coverage
  counts `.ts` files.
- **Adding a person does not wait for the answer:** the form is ready for the next name at once, and
  one that failed is kept beside it with its name, to try again or discard.
- **Deleting a person asks nothing and offers an undo,** which registers them again under a new id.
  Only someone in no bout can be deleted, so nothing refers to the old one.
- **Forms use `noValidate`** and show their own messages: the browser's follow the browser's
  language, not the app's.
- **What moves, and why, is `[animations]` in `README.md`.** What counts as an event is decided in
  `src/business/cues.ts`, never here: a component animates a cue, not a value that changed. The two
  exceptions are the clock, which has no entry to key off (`MainClock.tsx` keeps the phase it saw
  last), and the Senshu badge, which `AnimatePresence` follows.
- **Nothing that is a fact waits for Motion.** Its features load late, and may fail and be asked for
  again (`src/app/main.tsx`), so what stays on the board comes in with CSS; Motion does the banner, the
  winner's beat and what leaves.
- **A CSS animation starts again when its element does:** the score and the ladder take the cue's
  `entryId` as their key. It also starts again when its element moves in the DOM, so a mark lasts
  only as long as its cue.
- **Motion through `m` only:** `import * as m from "motion/react-m"`, inside the app's
  `LazyMotion`. Checked by `no-restricted-imports` in `eslint.config.js`.
- **A row of the board has its height whether or not anything is in it** (`Scoreboard.module.css`),
  so no value moves another. Add to a row that is there; a new row changes every position.
- **Parts of the board that must read as one surface are one box or overlap:** touching ones show a line
  at a display scaling. The clock's block is one box that holds the notice, the clock and the
  state, since overlapping edges still show a step where two are drawn. The two halves overlap. The
  banner's color is layered inside its edges for the same reason; the CSS says why.
- **A half sets `--field` and `--ink`,** its color and what is drawn on it, and its parts use only
  those: winning swaps them in the header, losing points both at the dim colors.
- **The settings come in as one prop,** `Settings` from `src/business/settings.ts`, and the control
  window changes them through `onSettingsChange`. A language change is that too, never
  `i18n.changeLanguage`: the other window follows the setting.
- The control window tells the display window which game to show, over a `BroadcastChannel`:
  `[stack]` in `README.md`.
