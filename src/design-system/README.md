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
- `roles.css`: the roles, each pointing at a base value with `var()`. Empty until the design
  hand-off.

## [contract] Contract

- Offers: custom properties on `:root`. Base values, one prefix per group: `--color-*`,
  `--size-*`, `--duration-*`, `--easing-*`, `--font-family-*`. Roles: `--role-*`.
- Set now: `--font-family-arabic` ("Noto Sans Arabic Variable": Arabic script and both Western
  and Eastern Arabic digits) and `--font-family-latin` ("Noto Sans Variable"). Every other value
  arrives with the design hand-off.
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
- **Review-only until a CSS linter is approved:** logical properties only, such as
  `margin-inline-start` and `inset-inline-end`, never physical ones; no raw color or size outside
  `base.css`; one naming pattern for custom properties (the prefixes above) and kebab-case class
  names.
- Raw values live only in `base.css`. A role or a theme never holds a raw value.
