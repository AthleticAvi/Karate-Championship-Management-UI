# App

The composition root: the entry point and the router.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [theme] How to make a theme
- [facts] Facts

## [purpose] Purpose

Starts the app and wires the layers together. It builds what a screen needs from the other
layers and hands it over, so no screen reaches for a gateway itself. It holds no rule and no
view of its own.

## [owns] Owns

- `main.tsx`: loads the stylesheets, starts the translations and has `<html>` follow the
  language, then renders the app into `#root` of `index.html`, inside `StrictMode`, `LazyMotion`
  and `BrowserRouter`.
- `App.tsx`: the routes.
- `controlSession.ts`: `createControlSession`, the control window's sign-in: the session store, the
  client that sends its credentials, and `signIn` and `signOut`, wired together.
- `controlSetup.ts`: `createControlSetup(client)`, what the control window prepares a championship with:
  the lists, the calls that change them, and the chosen bout. No call rejects; one that changes a
  list answers once the list has been read again.
- `page.css`: what both windows' pages share: box sizing, the surface behind everything, the font
  of the active language and one line height for both.
- `themes/`: a file per theme, every value of its look: see `[theme]`. `corners.css`: square corners, over the
  rounded ones each theme gives.
- `themeFonts.ts`: `loadThemeFonts`, which loads the fonts a window is about to draw with.
- `theme.css`: the app's names, those in `[tokens]` of `README.md` and no other, each
  mapped onto a role or base value of the design system. Display sizes are px on the
  1920 × 1080 stage.
- `i18n.ts`: starts i18next with react-i18next, Arabic first, English switchable, and types the
  keys from the Arabic texts.
- `locales/ar.ts`, `locales/en.ts`: the texts, one module per language, bundled with the build.
  `locales/japaneseTerms.ts` holds the Japanese terms both share; `locales/textsLike.ts` is the
  type that holds English to the Arabic keys.
- `documentLanguage.ts`: writes `lang` and `dir` on `<html>` from the active language, after the
  start and on every change.
- `liveGame.ts`: `openLiveGame(client, gameId)`, the live game wired: the stores a window reads
  for one game and its main clock, and `close`. Open it once per game, not
  per render, and close it with the window.
- `runTimeSettings.ts`: `createRunTimeSettings`, the settings both windows follow, wired to their
  storage, `followSettingsLanguage`, which has the translations follow the language, and
  `followSettingsLook`, which writes `data-theme` and `data-corners` on `<html>`.
- `controlScoring.ts`: `createControlScoring`, the bout being scored: open from the moment it is chosen
  until another is, whatever the window shows, and told to the display; and opening the display window.
- `displayedGame.ts`: `createDisplayedGame`, the game the display shows: the one the control window
  chose, or `?game=<id>` in the address, for development and tests; and the cues the
  display animates. It connects while something reads it and closes with the last reader.
- `motionFeatures.ts`: the Motion features, `domAnimation`, which `LazyMotion` loads through a
  dynamic import, so the build puts them in a chunk of their own.
- `testing/`: support for the integration suite only, in every layer. `renderWithTranslations`
  renders with the app's translations started and `<html lang dir>` following them;
  `network.ts` gives `test` with MSW's worker as the `network` fixture. `championshipFixture.ts` stands
  in for the backend's setup endpoints and remembers what it is told; `scoredGameFixture.ts` does the
  same for one game being scored; `controlParts.ts` builds what the control window needs; `openControlWindow.tsx` opens
  the control window signed in on one.
  `settings.ts` gives settings kept in memory; `appStyles.ts` loads the app's stylesheets, for a test
  that reads a size or a color.

## [contract] Contract

- Offers: the control window at `/control` and the display window at `/display`; `/`
  redirects to `/control` in the client.
- Requires: an element with id `root` in `index.html`, and `<html lang="ar" dir="rtl">` there, so
  the first paint is right to left before the script runs.
- Stylesheets: `src/design-system/base.css`, `theme.css`, `corners.css`, `page.css`, and every file in
  `themes/`, found by `import.meta.glob`. Their order does not matter: no two set one name with the
  same weight.

## [may-call] May call

Every layer (`screens`, `gateways`, `business`, `data`), the design system and any runtime
dependency in `package.json`, not a dev dependency. Nothing
outside the layers: a file in `src/` that sits in no layer folder fails. Checked by the
`allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

**Integration tests, in any layer:** an `*.int.test.ts(x)` file, and `testing/`, may also
import `vitest`, `vitest-browser-react` and `msw`, and the test may import `testing/`. Nothing
but an integration test may import `testing/`: the rule `no-test-support-outside-tests` refuses
it, so the build never holds the test packages.

**Test fixtures:** made-up data sits in the layer whose types it builds, as `*Fixture.ts`. Only a
test or another fixture may import one: the rule `no-fixtures-outside-tests`.

## [theme] How to make a theme

What a theme is, and what it may not change: "How a theme is made" in `[tokens]` of `README.md`. No
component changes for one: it has a name to set, or needs one, with today's look as its value for all.

1. **Pictures first:** `npm run looks:update` before any change.
2. **The values** go into `src/design-system/base.css`, in generic words, then `themes/<name>.css` points
   at them. Start from the nearest theme's file: every role, then the names of `theme.css` it changes.
   Only the board's lists (step 3) are written in the theme's file itself.
3. **The board** is `--board-rows` and `--half-columns`, the lines each part goes by, listed under "The
   board's arrangement" in `[tokens]`. Start from the nearest theme's list, or the one for all in
   `base.css`, and keep every name in it; the rows add up to 1080 px. A list as for all is left out, and
   one a second theme takes moves to `base.css`. Then what a part stands on (`--names-on`,
   `--senshu-on`, `--ladder-on`) and the clock's block (`--clock-*`, `--state-*`).
4. **The timer strip** on the desk is a surface of its own: the `--timer-*` names.
5. **The name** goes into `themes` in `src/business/settings.ts`, and its label under
   `settings.themeNames` in both languages. A new font also needs its package's import in `base.css`.
6. **The record:** tables headed with the theme's name in `[tokens]`, of only what differs from the value
   for all. `npm run check:theme` names each one that is missing, with its value. The board's lines go
   into a table of their own, or they stretch the others.
7. **The tests** run through `themes`. Give the new one its entry in `winnerSizes`
   (`Scoreboard.int.test.tsx`), `surfaces` and `round` (`look.int.test.tsx`), and `themeNames`
   (`settings.int.test.tsx`).
8. **Look at it:** `npm run looks:update -- -t " <name>"` draws the new theme into `.looks/<name>/`, and
   `npm run looks` must then pass for the others.

**Pictures of every theme.** `npm run looks` draws both windows in every theme and state
(`looks.int.test.tsx`) and compares them with those in `.looks/`, which git ignores: they hold for one
machine only. What differs is in `.looks/changed/`, with a picture of the difference, and one with nothing to
compare with fails. `npm run looks:update` takes the pictures anew, so take them on the commit to compare
with. `-- -t "display refined"` keeps either to some of them.

## [facts] Facts

- **A new client route needs a backend security row.** The backend forwards `/control` and
  `/display` to `index.html` and serves `/`, `/index.html`, `/assets/**`, `/favicon.ico`,
  `/favicon.svg` and `/fonts/**`. It denies any other path.
- **Arabic is the source language.** Its texts type every `t()` call: a key, a `{{variable}}` or a
  plural's `count` it does not hold fails `tsc`. **Both languages hold the same keys:** `en.ts`
  ends in `satisfies TextsLike<typeof ar>`, so a key either one lacks fails `tsc`, in `en.ts`. A
  plural is one key per form, `<key>_zero` to `<key>_other`, which a lint rule allows in `locales/` only; English holds `_one` and `_other` of a
  plural, whatever forms Arabic has; ordinal keys
  (`_ordinal_one`) are not allowed yet. See
  `context/workflow/web-frameworks/react/design/translation.md`.
- **A term is two texts:** `terms.japanese.<term>` in Latin letters and `terms.meaning.<term>`
  in the active language. Words with no Japanese term, such as `bout` and `winner`, are in
  `terms.meaning` only. The table and the wording rules are in `[texts]` of `README.md`.
- **Each window starts its own instance** in the stored language. The language is a setting: a
  screen changes the setting, never i18next, and `followSettingsLanguage` changes the language
  of this window, and of the other when its storage event arrives.
- **Integration test files share one origin, so one `localStorage`.** A test takes
  `testing/settings.ts`, or a storage key of its own; only `main.int.test.ts` writes the app's key.
- **The `storage` event never fires in the document that wrote,** so a test writes from an
  `iframe` to stand for the other window.
- **`lang` and `dir` are set here, not in a screen:** once per page load, outside React, as the
  entry point's work. `followLanguage` takes the element as a parameter, so its unit test runs in
  Node.
- **The names are worked out again under each `data-theme`,** since a custom property's `var()` is
  resolved where it is declared. That is what lets the preview be dark on a light page.
- **The look is on `<html>` before the first paint.** The built page's script blocks rendering
  (`vite.config.ts`), and sets the look before it waits for anything. Checked by `e2e/servedUi.e2e.ts`.
- **Each window has its own theme on `<html>`:** `main.tsx` tells `followSettingsLook` which window it is.
- **No text is drawn before its font.** `main.tsx` waits for the shown themes' fonts before the first
  render, and hands `createRunTimeSettings` the same wait for what another window writes, so the display
  changes its theme with the font there. Not past a second, and never for a font that fails. The control
  window's own change applies at once.
- **`Alexandria Digits Variable` is the same file under a second name,** with no Eastern Arabic digits in
  its `unicode-range` (`base.css`), and `Rubik Digits Variable` and `Cairo Digits Variable` likewise: the browser takes those from the next family, so no component
  knows which digits a theme's font can draw.
- **`Noto Naskh Arabic Centered Variable` is its package's files with another ascent and descent**
  (`base.css`): as it comes, a capital stands a seventh of its size over the middle of its line, in every
  button and badge. A font that sits high or low is put right there, once, and not in the components.
- **The themes are checked against the record.** `npm run check:theme` fails when a `[tokens]`
  name is missing from `theme.css` or another name is there, when one holds anything but a
  `var()` of a role or base value (a theme's own board lists aside), and when a name does not come to
  the value `[tokens]` gives, under each theme and corner style. A value change is made in the theme's file and in `[tokens]` together. A
  font is a list, compared whole: the family the variable package registers, then the fallback.
- **Two names may share a value and still change apart.** `--color-band` points at the block role
  and `--color-surface` at the surface role, so the control's surface changes without the clock's
  band; `--color-clock` and `--color-text` likewise.
- React Router in declarative mode: `<Routes>` and `<Route>` elements, not a route object.
- **A test reaches the translations through `testing/renderWithTranslations.tsx`,** never by
  importing `i18n.ts`: a screen may not import `src/app/`, and the helper starts them as the
  entry point does. It starts a new instance per call, which becomes react-i18next's module-wide
  one.
- **`controlSession.client` is the client for the control window's calls:** it sends the signed-in
  user's credentials, and a 401 to them returns the window to sign-in. The display's calls use a
  plain `createApiClient()`.
- `App.int.test.tsx` tests the routes only, so a stand-in replaces each window. The control window
  itself, from the form to the request, is tested in `signIn.int.test.tsx`, here because only the
  composition root builds it whole. That test loads the stylesheets, so it can measure targets.
- **`LazyMotion` is `strict`, but that guards nothing in the page:** Motion's check runs only
  where a `process` global exists, which a browser page lacks. The lint rule
  `no-restricted-imports` in `eslint.config.js` is the check: it refuses the eager `motion`
  component.
