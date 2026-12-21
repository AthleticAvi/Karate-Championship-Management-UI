# Design system

Generic design tokens in plain CSS: base values and the roles that point at them. Its first copy
lives here, to be moved out as a library of its own once proven, so nothing in it may know the
app.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts

## [purpose] Purpose

Defines every raw value once, as a CSS custom property, and the roles that give those values a
purpose. An app maps its own names onto the roles in a theme of its own, and its components use
those names. Project agnostic: no project or domain term in a name, a file name, a comment or
these docs.

## [owns] Owns

- `base.css`: the base values, and the fonts. It imports the two variable font packages, whose
  faces each cover a subset by `unicode-range`, and names their families.
- `roles.css`: the color roles, each pointing at a base value with `var()`: primary and
  secondary, two equal accents; on-accent; surface and on-surface; warning; focus.

## [contract] Contract

- Offers: custom properties on `:root`. Base values are `--base-<group>-<name>`, the groups
  `color`, `font`, `size`, `space`, `duration` and `easing`. Roles are `--role-<name>`.
- The two prefixes are the design system's own: an app names nothing `--base-*` or `--role-*`,
  so its names, such as `--color-*` or `--size-*`, never collide with one.
- Fonts: `--base-font-family-arabic` ("Noto Sans Arabic Variable": Arabic script and both
  Western and Eastern Arabic digits) and `--base-font-family-latin` ("Noto Sans Variable"), the
  family names the variable packages register, each followed by the same fallback: Segoe UI,
  Tahoma, then `sans-serif`.
- Requires: the importer loads `base.css`, then `roles.css`, before any stylesheet that uses
  them.

## [may-call] May call

Nothing in the app, and only the font packages from outside. Checked by:

- `.dependency-cruiser.js`, run by `npm run arch`, for a script file here: its own files only.
- `npm run check:generic`, for CSS, which dependency-cruiser does not read: a path in `url()`,
  `@import` or `composes ... from` that resolves outside this folder fails, relative or from the
  root (`/src/...`). Comments are skipped.

## [facts] Facts

- **Generic is checked.** `npm run check:generic` (`scripts/checkGeneric.js`) fails on a project
  term from `projectTerms` in `context/workflow.json` in any file name or content here, split
  into words at camelCase, acronyms, digits and underscores. It reuses the matcher of `context/tools/terms.ts`.
- **Review-only words.** Everyday words that also have a domain sense, such as `band`, `ladder`
  and `display`, cannot be banned: a reviewer checks that they mean the everyday thing here.
  `--base-size-display-*` is display type, large text read at a distance.
- **Three tiers, each pointing at the one below:** base values hold the raw values; a role is
  one `var()` of a base value; the app's theme is one `var()` of a role or base value.
  `npm run check:theme` (`scripts/checkTheme.js`) fails on a raw value, a fallback or any other
  target in a role or the theme, a base value that uses `var()`, a base name outside
  `--base-*`, a role outside `--role-*`, a name declared twice, or a token declared outside
  `:root`.
- **Each value once in its scale.** The palette holds each color once, checked, case aside. A
  size may repeat across scales, as a text size and a space step do with 16px, so they change
  apart; within one scale, a repeat is review-only.
- **A font starts with the name its package registers.** The variable packages add " Variable" to
  the font's name, and a first family no face registers falls back without a word. The theme
  check reads the faces `base.css` imports and fails on such a family. The families after the
  first are on the machine, so nothing checks them against a face.
- **A mark's size is in em,** which a custom property passes on as written: it resolves on the
  element that uses it, against that element's own font size. Use it where the label's font size
  applies.
- **No size here knows the screen.** Any other size is px, as the app uses it: the app decides whether a
  window takes it as it is or scales a fixed stage holding it.
- **Review-only until a CSS linter is approved:** logical properties only, such as
  `margin-inline-start` and `inset-inline-end`, never physical ones; no raw color or size outside
  `base.css`, which the check covers for roles and the theme only; kebab-case class names.
