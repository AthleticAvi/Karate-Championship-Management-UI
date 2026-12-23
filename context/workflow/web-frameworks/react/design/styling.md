# Styling and motion in React

Applies when: styling a component, CSS Modules, design tokens, CSS custom properties, a theme, several themes on one page, a nested theme that keeps the outer colors, a design system folder, where a stylesheet goes, Motion, LazyMotion, the m component, an animation library inflating the main bundle, "You have rendered a motion component within a LazyMotion component"
Status: enforced
Builds on: `design/layers.md`, `design/web-ui.md`, `web-frameworks/react/design/layers.md`

## Index

- [tokens] Tokens: base, roles, theme
- [css-modules] One CSS Module per component
- [rtl] Right to left: logical properties
- [motion] Motion, loaded lazily
- [verify] Verify
- [sources] Sources

## [tokens] Tokens: base, roles, theme

| Layer | Holds | Lives in |
|---|---|---|
| Base values | Every raw value once: palette, size steps, durations, easing, font families | A design system folder that imports nothing from the app |
| Roles | What a value is for, such as primary, surface or focus, each a `var()` of a base value | The same folder |
| Theme | The app's own names, each a `var()` of a role or base value | The composition root |

- Plain CSS, not React: it sits here while one stack uses it, and moves up when a second does
  (`[layering]` in the workflow README).
- Each token is a CSS custom property on `:root`. Custom properties inherit, so a component's
  stylesheet reads one with `var()` and imports nothing. The exception is a property registered
  with `@property` and `inherits: false`.
- The entry point imports the stylesheets once, in order: base, roles, theme. The design system
  never sees the app's names, so it can move out of the app unchanged. The layers and the order
  are review-only.
- **A script dependency checker does not read CSS.** An `@import` or `url()` from the design
  system into the app passes the architecture test unseen. Check CSS paths with a tool that reads
  them, or mark the rule review-only.
- **Give the design system prefixes of its own,** one for base values and one for roles, that
  no app name starts with. An app's names often take the obvious group prefixes (`--color-*`,
  `--size-*`), and a base value under the same prefix can be overwritten by a theme name or
  mistaken for one.
- **A value once within its scale, not once in the file.** A text size and a space step may hold
  the same px and still change apart. Merging them into one token links what was never decided
  together. A palette is one scale: the same color twice is a mistake a check can catch.
- **Two theme names with the same value may point at different tiers** (one at a role, one at the
  base value) when they must change apart. Pointing both at one role links them.
- **Fixed-stage sizes against window sizes.** A screen designed on a fixed stage, scaled as one
  to fill the window, takes its sizes as px on that stage; another window takes px as they are.
  The tokens stay plain px either way: the scaling belongs to the stage, not to the token. Say in
  the theme which names are stage px.
- **Check the tiers with a script, when no CSS linter is approved:** read the custom properties
  on `:root` of each tier, and fail when a role or theme name holds anything but one `var()` of
  a name the tier below declares (a fallback is a raw value), and when the theme's names differ
  from the recorded list. A declaration inside `@media` or another block is a second definition:
  refuse it, or read it on purpose.
- **A variable font's package may register the family under another name,** such as the font's
  name with " Variable" added. A `font-family` with the font's own name then matches no face, and
  the browser falls back without a word. Use the registered name, and check the first family of
  each family token against the `font-family` of the `@font-face` rules the imported stylesheets
  declare. The families after it are the fallback, from the machine: no face declares them.
- **A theme set on part of a page needs the derived names declared again there.** A `var()` inside a
  custom property is resolved on the element that declares it, and what is inherited is the result.
  Declare the theme's names on `:root` and on every element with the theme attribute, not on `:root`
  alone. Checked by: a browser test of one theme inside another.
- **A theme changes values, never components.** No component asks which theme is on. Where one needs
  another structure, it asks a named value with a style query, `@container style(--<name>: <value>)`.
  A misspelled name there matches nothing, without a word: only a test tells.
- **An `em` in a custom property resolves where it is used,** not where it is declared: the
  property passes the text on. It suits a mark sized by the text beside it. A property registered
  with `@property` as a length resolves on the element that declares it instead.
- A raw value outside the base layer, and a component naming a base value or role instead of a
  theme name: a CSS linter refuses the raw value, see
  `[css-lint]` in `languages/typescript/tooling/static-analysis.md`; the wrong tier is review-only.

## [css-modules] One CSS Module per component

- A component's styles sit next to it, `<Component>.module.css`. Class names in a CSS Module are
  scoped locally by default, so two components' classes never clash. Review-only.
- A CSS Module is plain CSS: it reads tokens with `var()` and holds no raw value that has a token.
  Checked by: a CSS linter, see
  `[css-lint]` in `languages/typescript/tooling/static-analysis.md`; a value with no rule there is
  review-only.
- The component imports the module and passes its classes to `className`. Which import form and
  what types the bundler gives: see the bundler's how-to.

## [rtl] Right to left: logical properties

See `[rtl]` in `design/web-ui.md`.

## [motion] Motion, loaded lazily

- `motion` components load their animation and gesture features at once. For a small first
  load, render `m` components (`import * as m from "motion/react-m"`) inside one `LazyMotion` at
  the composition root. Where `LazyMotion` sits is review-only.
- Load the features with a function that returns a dynamic import of a module re-exporting the
  bundle from `motion/react`. The features then load after the first render, and the bundler
  emits them in a chunk of their own.
- The bundles: `domAnimation` (animations, variants, exit animations, tap, hover and focus
  gestures), `domDrag` (adds pan and drag), `domLayout` (adds layout animations) and `domMax`
  (all of them). Take the smallest that covers the use. Review-only.
- **`strict` does not guard the page.** It is meant to throw when a `motion` component renders
  inside `LazyMotion`, but the check runs only where a `process` global exists, such as a test
  in Node. A page served by the bundler has none, in development or in a build, so nothing
  throws there. The real check is a lint rule: `no-restricted-imports` refusing `motion` and
  `Reorder` from `motion/react`, the entries `motion/react-client`, `motion/react-sync` and
  `motion/remix`, and the underlying `framer-motion` package and its subpaths. `Reorder` also
  comes from `motion/react-m`, built on `m`. The rule sees static imports only: refuse a dynamic `import()` of the same entries with `no-restricted-syntax` on `ImportExpression`.
- **An element that leaves keeps its last props,** so its `exit` cannot see what replaces it. Pass
  that as `custom` on `AnimatePresence`, and make `exit` a variant that is a function.
- **`initial={false}` also holds back the first animation** of an element that mounts together with the
  reason to animate it. StrictMode hides that: its second mount starts the animation in
  development only. Give it a real `initial`, and test animations without StrictMode.
- **`LazyMotion` asks for the features once and swallows a failure.** Until they load, an `m` element
  stays at its `initial`, hidden if that hides it. Retry inside the loading function, and bring in
  with CSS whatever must be seen.
- **`useReducedMotion` is read once per mount.** A component already on the page does not follow a
  later change of the setting; a CSS media query does.
- **A test reads and moves real animations** with `element.getAnimations()`: pause one and set
  `currentTime` to measure any moment of it, with no waiting. An animation of a custom property is
  one too. Reduced motion is emulated over the browser's debugging protocol, and Motion hears of it a
  frame later.
- The composition root wires `LazyMotion`; a screen only renders `m` components. The layer
  matrix names the package in both rows.

## [verify] Verify

- The build emits the features in a chunk of their own, and the main chunk grows by about the
  features' size when they are passed in synchronously instead.
- A deliberate `motion` import fails the lint rule.
- An `@import` from the design system into the app fails a check, or is listed as review-only.

## [sources] Sources

- vite.dev/guide/features, "CSS Modules": the `.module.css` suffix, `css.modules`.
- github.com/css-modules/css-modules: class names scoped locally by default.
- developer.mozilla.org, "Using CSS custom properties": inheritance, `:root`. "@property":
  `inherits`.
- motion.dev/docs/react-animate-presence: `custom` for dynamic variants on exit.
  motion.dev/docs/react-accessibility: `useReducedMotion`.
- motion.dev/docs/react-reduce-bundle-size and /react-lazy-motion: `m`, `LazyMotion`, the
  feature bundles and their contents, the dynamic import, `strict`.
- Learned in practice, version 15: `useReducedMotion` keeps its first value in state, and
  `LazyMotion` drops a rejected load, read from the source; `initial={false}` on a new element, in Edge.
- Learned in practice, version 15 with a version 8 bundler: `invariant` in `motion-utils` is
  guarded by `typeof process !== "undefined"`, which stays in the bundled dependency, so `strict`
  never throws in the page; the features in a chunk of their own; the entries that export
  `motion` components, read from the package's `exports`; `Reorder` in `motion/react-m`.
