# Web UI

Applies when: a web page or screen in any framework, a form, validation messages, validate on blur, a submit click that misses, an error under a field, aria-describedby, aria-invalid, a submit that seems to do nothing on a phone, a message off screen, the on-screen keyboard covering content, a font without the letters of a second language, a fallback font that looks thin, styling by lang attribute, :lang versus [lang], right-to-left layout, logical properties, margin-left in a right-to-left page, digits or a time in the wrong order, :dir(rtl), scaling a fixed-size screen, a stage off center, shrinking text to fit, an ellipsis that stays, letters cut off under a clamped line, overflow-clip-margin ignored, a faint line between two boxes at some zoom or window size, digits of different widths in one script, letters too high in every button, a subgrid in the other direction, response headers missing on the live site, CSP or frame options seem dropped by a host, a stale build on the preview, scripts injected by a host, a consent banner blocked by CSP, works locally but not on the host, accessibility testing, 200% zoom, reflow, focus ring contrast, focus hidden under a sticky header, a language switch showing codes, label in name, visually hidden text, contrast checker undecided results, error states not scanned, form text forwarded to an email, control characters, bidi override, forged lines in an email, a lead refused for a tab
Status: enforced

## Index

- [form-messages] Form messages a phone user can see
- [script-fonts] A font without the letters of a second script
- [rtl] Right to left: logical properties
- [stage] A fixed stage, scaled
- [host-edge] Check headers and injected scripts on the host's preview
- [accessibility] Accessibility checks a scanner misses
- [forwarded-input] Form text forwarded to an email or another system
- [verify] Verify
- [sources] Sources

## [form-messages] Form messages a phone user can see

- One status line under the submit button falls off the screen on a phone when the button sits
  near the bottom edge. A valid submit then looks like nothing happened.
- Show each validation error under its own field, tied to it with `aria-describedby`, and mark
  the field `aria-invalid`. Focus the first invalid field. Clear the error once it is corrected.
- After a valid submit, scroll the confirmation into view. Move focus off the input, to the
  button for example, so the on-screen keyboard closes and does not cover it.
- Reserve no empty space for a message before there is one: the form looks unbalanced.
- Validating a field when it loses focus: skip it when the visitor is pressing the submit button.
  The press moves focus off the field, the error then pushes the button down before the press
  ends, and the click misses it. The submit checks every field anyway. Mark the press on
  `pointerdown` over the button and clear it on the button's `click`, not on `pointerup`: on a
  touch screen the field loses focus after `pointerup`. `relatedTarget` is not enough, since some
  browsers do not focus a pressed button. Test it with a tap as well as a click. Leave an empty
  field alone on blur: tabbing past it is not a mistake yet.

## [script-fonts] A font without the letters of a second script

- A web font covers some scripts only. Text in another script, such as a name in a second
  language, falls back to a system font that often looks thin beside the web font.
- Mark that text with its `lang`, and give `:lang(<code>)` its own font stack: a platform font
  for each system, then a generic family. Not `[lang='<code>']`: it misses subtags, such as
  `<code>-<region>`, and text that inherits the language from an ancestor. Raise the weight when
  it still looks lighter than the text around it.
- **A font whose digits differ in width in one script:** declare its file again under a second
  family name, with a `unicode-range` that leaves those digits out, and list a font that has them
  next. No component has to know. Checked by: a test that measures each digit.
- **A font whose letters sit too high or too low in every button:** correct it once, with
  `ascent-override` and `descent-override` in its `@font-face`, not in each component.
- A stack that names several systems' fonts is proven only on the systems seen. Name the ones
  not seen.

## [rtl] Right to left: logical properties

- Use logical properties and values, such as `margin-inline-start`, `padding-inline-end` and
  `inset-inline-start`. Their physical meaning follows the writing mode and direction, so one
  stylesheet serves both directions.
- A physical property, such as `margin-left` or `left`, stays on the same side in a
  right-to-left page. Checked by: a CSS linter that refuses physical properties; without one,
  review-only.
- **Time in Arabic-Indic digits can read backwards, the seconds first.** With the colon in an
  `inline-block`, the two numbers are ordered as right-to-left runs, even in a left-to-right box. Put
  each number in a `<bdi>` and the whole time in `dir="ltr"`: in a right-to-left box, `<bdi>` alone
  still puts the seconds first. A plain inline element around the colon does no harm. Checked by: a test in the browser that
  compares the positions of the two.
- **`:dir(rtl)` with `dir="auto"` picks the font by the text's own direction,** so it
  separates a right-to-left script from a left-to-right one, not two scripts of the same direction:
  for those use `lang`, see `[script-fonts]`. A build tool whose target browsers predate `:dir()` may
  rewrite it to a list of `:lang()`, which follows the page's language instead: right in
  development, wrong in the build. Set the target to browsers that have it. Checked by: an
  end-to-end test on the built page.
- **Row names upside down in a mirrored subgrid:** in a subgrid whose `direction` differs from its
  parent's, Edge mirrors the names of the lines on both axes. Give the mirrored grid its own rows
  instead. Checked by: a test of where its parts are.

## [stage] A fixed stage, scaled

For a screen designed at one size and shown at any other. Checked by: a test in the browser at two
sizes, and at another shape.

- The frame is a size container (`container-type: size`), so the same stage fills a window or a
  thumbnail, with no script.
- `scale()` takes a number, and `tan(atan2(100cqi, <stage width>))` divides two lengths into one.
  Take the smaller of the two axes.
- **The stage off center in a frame smaller than itself:** an automatic grid track grows to the
  stage's unscaled size. Give the frame `grid-template: 100% / 100%`.
- **The stage keeps the scale of an earlier window size:** seen in Edge with its frame in a grid
  inside another grid. Make the frame an item of the outer grid. Checked by: a test that resizes the
  window and compares the stage's width with the frame's.
- **Text shrunk to fit still ends in an ellipsis:** `clientWidth` and `scrollWidth` are rounded, so
  a fraction too many remains. Aim a pixel under the box, and fit again on the document's fonts'
  `loadingdone`.
- **Shrunk text that wraps instead of ending in an ellipsis** (`-webkit-line-clamp`, with
  `text-wrap: balance`): a wrapped box takes the whole width, so with `dir="auto"` each text aligns
  by its own direction. To keep the parent's edge declare both `text-align: match-parent` and, after
  it, `text-align: -webkit-match-parent`: Chromium knows only the prefixed one.
- **Letters cut off under the last clamped line:** a line pitch below the font's height lets
  descenders and marks reach out of the box. `overflow-clip-margin` makes room. It needs
  `overflow: clip` on both axes, `hidden` ignores it, and Safari does not have it. It also shows the
  tops of the next clamped line: widen it only when there is none.
- **`overflow-clip-margin` with `calc()` is dropped without a word,** and nothing is let through:
  give it a length, or a custom property that holds one. Checked by: `CSS.supports()`, or the
  computed value.
- **A faint line where two boxes meet,** only at some window sizes or scale factors: the edge falls
  on a fraction of a device pixel, each box covers part of it, and what is behind shows through.
  Overlap them: a negative margin with the same padding moves no text, and a `box-shadow` under a
  later sibling moves nothing. A border over a background of another color does it too, outside
  the border. Do not clip that away, or the line moves inside: layer the two, as
  `linear-gradient(<fill>, <fill>) padding-box, <border color>`.
- **A test for that line reads screenshot pixels.** At a scale factor of 1 the browser snaps a half
  pixel between two halves of a centered stage: move the stage by a quarter pixel. Compare colors
  within a level or two: a CI machine's rasterizer rounds differently.
- `text-box: trim-both cap alphabetic` trims the box to the capital height and the baseline. That is
  the digits' own box where the font draws them that tall, so centering the box centers what is seen:
  check each digit set used. An older browser ignores it: fix the row's height, so nothing moves.

## [host-edge] Check headers and injected scripts on the host's preview

- A managed host may inject its own scripts at its edge after rendering: consent, analytics, a
  tag manager. It may also add, override or drop response headers. A local build shows none of
  this.
- Check headers and injected scripts on the host's real preview of a fresh build, never only on
  a local build. A preview tool that uploads the last build serves stale code, and missing headers
  then look like a host that drops them. Build, then preview, then conclude.
- A strict CSP written against the local build blocks the host's injected consent banner. List
  what the host injects, ship the policy report-only, and enforce it after the preview shows zero
  violations.

## [accessibility] Accessibility checks a scanner misses

- **Emulate 200% zoom with a smaller viewport,** half each side (640x400 for 1280x800). A larger
  root font does not: media queries keep the default size, so the layout never reflows.
- **Set the focus ring colour per background.** A light accent can fall under 3:1 on white. Tab
  through every control and check the ring's contrast against what is behind it.
- **A sticky header can hide the focused control.** Tabbing, check each focused control is not
  covered.
- **Treat a scanner's undecided contrast results as failures** until checked by hand.
- **Scan again with error and failure states shown:** the first scan sees the clean form only.
- **A control that shows a code needs the code in its accessible name** (WCAG 2.5.3, label in
  name): a language switch showing `EN` is named "EN English", not "English" alone.
- **Hide spoken-only text without `overflow: hidden`.** A scanner can read a clipped box as
  cut-off text, and `position: absolute` can scroll a right-to-left page sideways. A fixed,
  `clip-path`-hidden span avoids both.
- Learned in practice.

## [forwarded-input] Form text forwarded to an email or another system

- On the server, turn control characters, line and paragraph separators (U+2028, U+2029) and
  bidi embedding, override and isolate characters (U+202A to U+202E, U+2066 to U+2069) into
  spaces. Keep tab and line breaks in a free-text message; keep the marks LRM and RLM.
- Symptom without it: a bot forges or reorders lines in the recipient's email.
- Clean, do not refuse: refusing loses a real lead who pasted a tab.
- Learned in practice.

## [verify] Verify

- At 200% zoom, emulated by viewport, every control is reachable with the keyboard, its focus
  ring meets 3:1 and nothing covers it; a scan with errors shown passes.
- A field with a bidi override or a line separator reaches the recipient as spaces.
- At a phone width, with the submit button at the bottom of the screen, an empty, an invalid and
  a valid submit each show their message on screen.
- Every script on the page renders in its intended font on each system the stack names, or the
  unseen systems are listed.
- No physical property in the diff; the page renders the same in both directions.
- On the host's preview of a fresh build, the response headers are the intended ones and the
  console shows zero CSP violations.

## [sources] Sources

- developer.mozilla.org: `aria-describedby`, `aria-invalid`, "CSS logical properties and
  values".
- developer.mozilla.org, "atan2()": two lengths of any unit, an angle. "text-box": the trimmed
  edges, newly available in 2026. "Using container size and style queries": `container-type: size`.
  "overflow-clip-margin" and "text-align": browser support, `match-parent`.
- Learned in practice, in one Chromium browser: the reversed time in both directions, the off-center stage and the rounded
  widths; `:dir()` rewritten in the built CSS by a build tool with its default target.
- Learned in practice, in Edge: `overflow-clip-margin` and `calc()`; the face without some digits;
  the mirrored subgrid; the line where two boxes meet; the scale kept in a nested grid; a font
  centered by its overrides.
- Learned in practice: the status line off screen and the keyboard covering it on a phone; a web
  font for one script leaving a second script in a thin fallback.
- Learned in practice: a host injecting scripts at its edge, and a stale preview upload mistaken
  for a host dropping the application's headers.
