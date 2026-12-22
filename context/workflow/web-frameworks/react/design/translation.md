# Translation and text direction in React

Applies when: translating a React app, i18next, react-i18next, useTranslation, where i18n init goes, bundled translations offline, switching language, typed translation keys, CustomTypeOptions, a misspelled key compiles, a missing interpolation variable compiles, TS2589 on every t() call, translation files in JSON or TypeScript, plural keys failing a naming rule, a right-to-left language, setting html lang and dir, i18n.dir, languageChanged, resolvedLanguage undefined, plurals, Arabic plural forms, count, a hard-coded label
Status: enforced
Builds on: `design/layers.md`, `web-frameworks/react/design/layers.md`

## Index

- [layers] Where each part goes
- [start] Starting the instance
- [direction] `lang` and `dir` follow the language
- [typed-keys] Typed keys
- [plurals] Plurals
- [literals] No hard-coded labels
- [verify] Verify
- [sources] Sources

## [layers] Where each part goes

| Part | Layer |
|---|---|
| The resource files, one per language | Composition root |
| Creating and starting the instance | Composition root, once per page load, before the first render |
| Writing `lang` and `dir` on the document's root element | Composition root, once, after the start |
| `useTranslation` and `t` | Inbound gateway: components and their Hooks |
| A language change the user makes | Inbound gateway: an event handler calls `changeLanguage`, never an Effect |

- Business, data and outbound gateways never import the translation packages. Checked by: the
  architecture test, which names them only in the composition root's and the inbound gateway's
  rows. A `t` passed to them as a value is unseen: review-only.
- The rest of the table is review-only. The start is work once per app load: see `[effects]` in
  `web-frameworks/react/design/layers.md`.

## [start] Starting the instance

- `createInstance(options)`, `.use(initReactI18next)`, then `await init()`, which returns a
  promise. Review-only.
- **`initReactI18next` registers the instance module-wide** when `init()` runs, and
  react-i18next's hooks use it. The last instance started wins. `I18nextProvider`, or the `i18n`
  option of `useTranslation`, overrides it for a subtree: a component test passes its own
  instance that way. Review-only.
- **Render after the promise resolves.** `useSuspense` defaults to `true`, so `useTranslation`
  suspends while the instance is not ready, and fails the render with no Suspense boundary above
  it. Review-only.
- **Bundled resources:** pass them as `resources`, with no backend and no detector, and set
  `lng`. The docs say not to set `lng` with a detector. Review-only.
- **`fallbackLng`: set it to the main language.** Version 27 defaults it to `false`, which loads
  no fallback language; a change to an unlisted language then keeps the previous language and
  fires no `languageChanged`.
- **`supportedLngs`:** other languages are not loaded. With `fallbackLng` set, a change to one
  falls back to it. Checked by: a unit test that changes to an unlisted language, which fails
  without either setting.
- **`interpolation.escapeValue: false`:** React escapes what it renders. Escape `t()` output
  yourself before `dangerouslySetInnerHTML`. Review-only.

## [direction] `lang` and `dir` follow the language

- **Neither library sets the document's `lang` or `dir`.** The composition root writes both on
  the document's root element: `dir` from `i18n.dir(lng)`, which returns `rtl` or `ltr` by the
  language's reading direction.
- **Write them after `init()`, then on every `languageChanged`.** The docs say the event fires
  when `changeLanguage` is called, not whether `init()` fires it, so the first value is written
  directly.
- **`lang` from `language`, not `resolvedLanguage`.** The docs suggest `resolvedLanguage` for the
  language in use, but it stays `undefined` while that language has no translations. `language`
  is set either way, and with `supportedLngs` it is already the listed code. Pass it to `dir()`
  too: before `init()`, `dir()` with no language returns `ltr`. Checked by: the compiler, since
  `resolvedLanguage` may be `undefined`, and the unit test below.
- Write through `setAttribute` on a target passed in, so a unit test passes a stand-in and runs
  without a DOM. Checked by: a unit test per language, its `lang` and `dir` after the start and
  after each change.
- **The static HTML page starts in the default language,** `lang` and `dir` on `<html>`, so the
  paint before the script runs has the right direction. Review-only, unless a browser test reads
  the page.
- Layout follows `dir` through logical properties: see `[rtl]` in
  `web-frameworks/react/design/styling.md`.

## [typed-keys] Typed keys

- Augment `CustomTypeOptions` in `declare module "i18next"` with `defaultNS` and `resources`,
  typed from the source language's resources. A key the source language does not hold then
  fails the compiler. Checked by: the compiler.
- **Keep it checked:** a test calls `t()` with a missing key under `@ts-expect-error`. If the
  typed keys are dropped, the key compiles, and the unused directive fails the compiler.
- **Resource files as script modules, each object `as const`, not JSON.** The docs' example
  imports JSON, but an imported JSON value is typed `string`: keys are checked, while a missing
  `{{variable}}`, or a missing `count` on a plural, compiles. With literal values, version 27's
  `strictInterpolationChecks` fails both. Review-only: a file without `as const` widens silently.
  Once a text with a variable and a plural exist, a test like the one above, one for each, turns
  it into a check.
- **Plural keys break a camelCase naming rule:** `count_one`. Scope an exception to the resource
  files: a selector for object literal properties, filtered on the plural suffixes, that requires
  one of them and camelCase before it. Checked by: the lint rule. An ordinal key,
  `place_ordinal_one`, needs `_ordinal` allowed too.
- **Put the augmentation in a checked `.ts` module, not a `.d.ts`, when `skipLibCheck` is on.**
  The docs suggest a declaration file. Under `skipLibCheck` a broken import in it is not
  reported, and every `useTranslation` and `t()` call fails with TS2589, "Type instantiation is
  excessively deep and possibly infinite", far from the cause. Review-only.
- **Declaration merging needs `interface`.** A lint rule that prefers `type` reports it: suppress
  it on that line, with the reason. Review-only.
- **Only the source language types the keys.** A key missing from another language's file compiles
  and shows the fallback language's text. End the other file in
  `as const satisfies <mapped type of the source>`: a key either file lacks then fails the
  compiler. Checked by: the compiler.
- **Map plurals in that type.** Languages have different plural forms, so the same keys are not
  the same suffixes: turn a source key ending in any form into the forms the other language uses.
  A plain `keyof` comparison refuses correct plurals. Checked by: a type test with one
  `@ts-expect-error` each for a missing key, an extra key and a missing form.
- An object both files take from a shared constant is not checked for extra keys: `satisfies`
  refuses those in an object literal only. Harmless while both use the same constant.

## [plurals] Plurals

- One key per form, suffixed with the category `Intl.PluralRules` gives the language: `_zero`,
  `_one`, `_two`, `_few`, `_many`, `_other`. Arabic uses all six; English uses `_one` and
  `_other`. Pass the number as `count`. Never pick a form in code. Review-only.
- Without `count`, `t()` looks up the bare key only, never a form.
- For `count: 0`, a `_zero` form, where it exists, wins over the language's own form.
- Where `Intl.PluralRules` is missing, only `_one` and `_other` resolve.
- Since 27.1.0, a missing form falls back to `_other`.

## [literals] No hard-coded labels

- Every label rendered as text comes from `t()`. Checked by: a lint rule that refuses literal
  text in JSX.
- Lint rules that do: `no-literal-string` in eslint-plugin-i18next; `jsx-no-literals` in
  eslint-plugin-react. Check that each supports the linter's version: by its peer range, or by its
  changelog where it declares none, as eslint-plugin-i18next does.
- **The defaults of `no-literal-string` miss most labels.** Set all of these. Checked by: a probe
  file with one literal of each kind, a sentence with a space included, every one reported, and the valid ones beside them silent.
  - `mode: "jsx-only"`: the default, `jsx-text-only`, passes `{"text"}` and every attribute.
  - `jsx-attributes.exclude` with the props that hold no text. Never `include`: the whole value of
    an attribute not in the list is then skipped, so text inside `element={<h1>...</h1>}` passes.
    Exclude an animation library's props, or its object values are reported.
  - `words.exclude` with digits, punctuation and symbols only: `/^[\p{N}\p{P}\p{S}\s]+$/u`. The
    plugin anchors a string, not a RegExp: without the anchors, any text with a space passes. The
    default also passes any all-capitals word.
  - `should-validate-template: true`, or a template literal passes.
- **What it cannot be configured to see,** so add `no-restricted-syntax` selectors. Checked by:
  the same probe.
  - On a DOM element it reads only `alt`, `aria-label`, `placeholder`, `title` and `value`: not
    `label` on `<option>`, nor the other `aria-*` text attributes.
  - On an SVG element it reads no attribute, and it counts `<a>` as one, so `title` and `aria-label`
    on an HTML link pass too.
  - In such a selector, `:not(CallExpression Literal)` exempts a literal under **any** call, a
    `.map()` callback included: name the translation function, `CallExpression[callee.name='t']`.
- With type information, it passes a literal whose expected type is a union of literals.
- A literal built outside JSX, such as a map of labels, is unseen by any of these. Review-only.
- Turn the rule off for test files, which render literals of their own.

## [verify] Verify

- A key missing from the source language fails the compiler, and so does a missing
  `{{variable}}` or plural `count`, once the resources hold one.
- A key removed from either language's file fails the compiler.
- Dropping the `CustomTypeOptions` augmentation fails the compiler.
- A unit test shows `lang` and `dir` for each language after the start and after each change.
- The built page, loaded in a browser, has the default language's `lang` and `dir` on `<html>`
  after the script runs, and the other language's after a change.

## [sources] Sources

- i18next.com/overview/typescript: `CustomTypeOptions`, `defaultNS`, `resources` `as const`, the
  declaration file, JSON imports in the example, `strictInterpolationChecks`.
- i18next.com/misc/migration-guide, v26 to v27: `fallbackLng` defaults to `false`,
  `strictInterpolationChecks` on, a plural key needs `count` when its forms use it, `dir()`
  without a language returns `ltr`; react-i18next 17.1.13 or later, or 18, with i18next 27.
- i18next.com/overview/api: `init` and `changeLanguage` return promises, `dir(lng)`,
  `languageChanged` fires when `changeLanguage` is called, `language` and `resolvedLanguage`.
- i18next.com/overview/configuration-options: `resources`, `lng`, `fallbackLng`, `supportedLngs`.
- i18next.com/react/getting-started: `initReactI18next`, `escapeValue: false` and why, no `lng`
  with a detector, the setup imported at the entry point.
- i18next.com/react/latest/i18next-instance and /usetranslation-hook: `useSuspense` defaults to
  `true`, the hook renders again on a language change, the `i18n` option; neither page mentions
  `lang` or `dir`.
- i18next.com/translation-function/plurals: `count`, the suffixes, the Arabic example, `_zero`,
  missing `Intl.PluralRules`, the 27.1.0 fallback to `_other`.
- The eslint-plugin-i18next README, CHANGELOG (ESLint 10 from 6.1.4) and rule docs, and
  eslint-plugin-react's `jsx-no-literals` docs.
- Learned from the source of eslint-plugin-i18next 6.1: the two attribute limits above.
- Learned in practice, i18next 27.2 and react-i18next 18.0 with a TypeScript 7 compiler, from the
  packages' source and trial compiles: `setI18n` in `initReactI18next`; `resolvedLanguage`
  `undefined` with empty resources; an unlisted language with and without `fallbackLng`; JSON
  values typed `string`; the TS2589 symptom of a broken `.d.ts`; the unused `@ts-expect-error`.
