# Styling and motion in React

Applies when: styling a component, CSS Modules, design tokens, CSS custom properties, a theme, a design system folder, where a stylesheet goes, right-to-left layout, logical properties, margin-left in a right-to-left page, digits in the wrong order, scaling a fixed-size screen, shrinking text to fit, Motion, LazyMotion, the m component, an animation library inflating the main bundle, "You have rendered a motion component within a LazyMotion component"
Status: enforced
Builds on: `design/layers.md`, `web-frameworks/react/design/layers.md`

## Index

- [tokens] Tokens: base, roles, theme
- [css-modules] One CSS Module per component
- [rtl] Right to left: logical properties
- [stage] A fixed stage, scaled
- [lint] The CSS linter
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
- **An `em` in a custom property resolves where it is used,** not where it is declared: the
  property passes the text on. It suits a mark sized by the text beside it. A property registered
  with `@property` as a length resolves on the element that declares it instead.
- A raw value outside the base layer, and a component naming a base value or role instead of a
  theme name: a CSS linter refuses the raw value (see `[lint]`); the wrong tier is review-only.

## [css-modules] One CSS Module per component

- A component's styles sit next to it, `<Component>.module.css`. Class names in a CSS Module are
  scoped locally by default, so two components' classes never clash. Review-only.
- A CSS Module is plain CSS: it reads tokens with `var()` and holds no raw value that has a token.
  Checked by: a CSS linter, see `[lint]`; a value with no rule there is review-only.
- The component imports the module and passes its classes to `className`. Which import form and
  what types the bundler gives: see the bundler's how-to.

## [rtl] Right to left: logical properties

- Use logical properties and values, such as `margin-inline-start`, `padding-inline-end` and
  `inset-inline-start`. Their physical meaning follows the writing mode and direction, so one
  stylesheet serves both directions.
- A physical property, such as `margin-left` or `left`, stays on the same side in a
  right-to-left page. Checked by: a CSS linter, see `[lint]`.

- **Time in Arabic-Indic digits can read backwards, the seconds first.** With the colon in an
  element of its own, such as an `inline-block`, the two numbers become two right-to-left runs,
  even in a left-to-right box. Put each number in a `<bdi>`. Checked by: a test in the browser that
  compares the positions of the two.
- **`:dir(rtl)` with `dir="auto"` picks the font by the text's own script,** when a page mixes
  scripts and each has its own font family. A build whose target browsers predate `:dir()` may
  rewrite it to a list of `:lang()`, which follows the page's language instead: right in
  development, wrong in the build. Set the target to browsers that have it. Checked by: an
  end-to-end test on the built page.

- **Row names upside down in a mirrored subgrid:** in a subgrid whose `direction` differs from its
  parent's, Edge mirrors the names of the lines on both axes. Give the mirrored grid its own rows instead.
  Checked by: a test of where its parts are.

## [stage] A fixed stage, scaled

For a screen designed at one size and shown at any other. Checked by: a test in the browser at two
sizes, and at another shape.

- The frame is a size container (`container-type: size`), so the same stage fills a window or a
  thumbnail, with no script.
- `scale()` takes a number, and `tan(atan2(100cqi, <stage width>))` divides two lengths into one.
  Take the smaller of the two axes.
- **The stage off center in a frame smaller than itself:** an automatic grid track grows to the
  stage's unscaled size. Give the frame `grid-template: 100% / 100%`.
- **Text shrunk to fit still ends in an ellipsis:** `clientWidth` and `scrollWidth` are rounded, so
  a fraction too many remains. Aim a pixel under the box, and fit again on the document's fonts'
  `loadingdone`.
- **Shrunk text that wraps instead of ending in an ellipsis** (`-webkit-line-clamp`, with
  `text-wrap: balance`): a wrapped box takes the whole width, so with `dir="auto"` each text aligns
  by its own script. `text-align: -webkit-match-parent` keeps the parent's edge.
- **Letters cut off under the last clamped line:** a line pitch below the font's height lets
  descenders and marks reach out of the box. `overflow-clip-margin` makes room, but it also shows
  the tops of the next clamped line: widen it only when there is none.
- **`overflow-clip-margin` with `calc()` is dropped without a word,** and nothing is let through: give it a
  length, or a custom property that holds one. Checked by: `CSS.supports()`, or the computed value.
- **A font whose digits differ in width in one script:** declare its file again under a second family name,
  with a `unicode-range` that leaves those digits out, and list a font that has them next. No component
  has to know.
- **A faint line where two boxes meet,** only at some window sizes or scale factors: the edge falls
  on a fraction of a device pixel, each box covers part of it, and what is behind shows through.
  Overlap them: a negative margin with the same padding moves no text, and a `box-shadow` under a
  later sibling moves nothing. A border over a background of another color does it too, outside
  the border. Do not clip that away, or the line moves inside: layer the two, as
  `linear-gradient(<fill>, <fill>) padding-box, <border color>`.
- **A test for that line reads screenshot pixels.** At a scale factor of 1 the browser snaps a half
  pixel between two halves of a centered stage: move the stage by a quarter pixel. Compare colors
  within a level or two: a CI machine's rasterizer rounds differently.
- `text-box: trim-both cap alphabetic` makes a box of the digits themselves, so centering the box
  centers what is seen. An older browser ignores it: fix the row's height, so nothing moves.

## [lint] The CSS linter

Stylelint, run over every stylesheet, in the gate with `--max-warnings 0`.

- **Its Node floor moves with its major version.** Version 18 needs a newer Node 24 than version
  17 does: check its `engines` against the repo's floor before choosing.
- **Logical properties** come from a plugin, such as `stylelint-plugin-logical-css`, with its
  three rules for properties, keywords and units.
- **No raw value** needs no plugin: `color-no-hex`, `color-named: "never"`,
  `function-disallowed-list` for the color functions, and `unit-disallowed-list` for absolute and
  font-relative lengths, all four turned off in `overrides` for the base values file.
  `unit-disallowed-list` also reaches media queries, where `var()` cannot be used.
- **Class names:** `selector-class-pattern`.
- It does not read `.gitignore` by itself: pass `--ignore-path .gitignore`, and quote the glob so
  the shell does not expand it.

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
- The page renders the same in both directions: no physical property in the diff.

## [sources] Sources

- vite.dev/guide/features, "CSS Modules": the `.module.css` suffix, `css.modules`.
- github.com/css-modules/css-modules: class names scoped locally by default.
- developer.mozilla.org, "CSS logical properties and values": flow-relative properties, their
  physical meaning set by the writing mode. "Using CSS custom properties": inheritance, `:root`.
  "@property": `inherits`.
- developer.mozilla.org, "atan2()": two lengths of any unit, an angle. "text-box": the trimmed
  edges, newly available in 2026. "Using container size and style queries": `container-type: size`.
- motion.dev/docs/react-animate-presence: `custom` for dynamic variants on exit.
  motion.dev/docs/react-accessibility: `useReducedMotion`.
- motion.dev/docs/react-reduce-bundle-size and /react-lazy-motion: `m`, `LazyMotion`, the
  feature bundles and their contents, the dynamic import, `strict`.
- Learned in practice, in Edge: `overflow-clip-margin` and `calc()`; the face without some digits.
- Learned in practice: the reversed time, the off-center stage and the rounded widths, in Edge; `:dir()`
  rewritten in the built CSS, Vite 8 with its default target.
- Learned in practice, version 15: `useReducedMotion` keeps its first value in state, and
  `LazyMotion` drops a rejected load, read from the source; `initial={false}` on a new element, in Edge.
- Learned in practice, version 15 with a version 8 bundler: `invariant` in `motion-utils` is
  guarded by `typeof process !== "undefined"`, which stays in the bundled dependency, so `strict`
  never throws in the page; the features in a chunk of their own; the entries that export
  `motion` components, read from the package's `exports`; `Reorder` in `motion/react-m`.
