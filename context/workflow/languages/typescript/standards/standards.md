# TypeScript coding standards

Applies when: writing or reviewing any TypeScript source; tsconfig compiler flags; strict mode; naming; imports and exports; default or named exports; type or interface; arrow functions or declarations; file names; any or unknown; null or undefined; enum; readonly; a lint rule that enforces a standard; a type error or a removed option after a compiler upgrade; a tool that needs the compiler API
Status: enforced
Scope: language level only. Framework rules live with the framework.
Builds on: `standards/standards.md`, `[functional]` in `design/principles.md`

## Index

- [checks] What checks each rule
- [strict-flags] The strict flags and why
- [defaults] Version 6 defaults, version 7 errors
- [style] Imports, errors and switches
- [functional-first] Functional first
- [types] Types
- [naming] Naming
- [house-style] House style
- [verify] Verify
- [sources] Sources

## [checks] What checks each rule

- **tsc:** the compiler flags in `[strict-flags]`, and every rule this file marks "Checked by:
  tsc". A violation fails `tsc -b`.
- **ESLint:** every rule this file marks "Checked by:" with a rule name. typescript-eslint's
  `strictTypeChecked` preset supplies some; the config adds the rest. A violation fails
  `eslint --max-warnings 0`. Which tool owns what: see `languages/typescript/tooling/static-analysis.md`.
- **Review-only:** every rule marked so, because neither tool has a rule for it. When one gains
  one, name it here and drop the mark.

## [strict-flags] The strict flags and why

Every tsconfig that type-checks source sets these. Checked by: tsc.

Unused locals and parameters are left to the linter, not to `noUnusedLocals` and
`noUnusedParameters`: checked by `@typescript-eslint/no-unused-vars`. A `_` prefix does not
exempt a name: see `[naming]`. With the rule's default `args: "after-used"`, an unused parameter
before a used one passes, so a callback keeps its position without a placeholder name. An unused
`catch` variable is reported: write `catch {}`.

| Flag | Catches |
|---|---|
| `strict` | The strict family: implicit `any`, unchecked `null` and `undefined`, unsound function types, `catch` variables typed `any`, and the rest of the family |
| `noUncheckedIndexedAccess` | An index or record read typed as always present: it adds `undefined` to it |
| `exactOptionalPropertyTypes` | `undefined` assigned to an optional property: the property is the declared type or absent |
| `verbatimModuleSyntax` | A type imported without `type`. Imports without `type` stay, those with it are dropped, so a single-file transpiler emits the same code |
| `isolatedModules` | Code a single-file transpiler cannot compile alone. On by default under `verbatimModuleSyntax`; bundlers ask for it by name |
| `erasableSyntaxOnly` | Syntax with runtime meaning: `enum`, a `namespace` with code, class parameter properties, `import =` and `export =`, `<T>value` assertions |
| `noFallthroughCasesInSwitch` | A non-empty `case` that falls into the next |

## [defaults] Version 6 defaults, version 7 errors

- **Version 6 changed the defaults and version 7 keeps them:** `strict` on, `module` `esnext`,
  `target` the latest stable ECMAScript, `types` `[]`, `rootDir` `./`,
  `noUncheckedSideEffectImports` on. Set `strict` anyway, so the intent survives a copied config.
- **`types` is `[]`.** A global or ambient type from a types package, such as a runtime's
  `process` or a bundler's client types, is unknown until its package is listed in `types`.
  "Cannot find name" on a global after an upgrade is this. `["*"]` restores the old behaviour.
- **Removed in version 7, now a hard error:** `baseUrl`; `moduleResolution` `node10` and
  `classic`; `target: es5`; `downlevelIteration`; `module` `amd`, `umd`, `systemjs` and `none`;
  `esModuleInterop`, `allowSyntheticDefaultImports` or `alwaysStrict` set to `false`; the `module`
  keyword on a namespace; `asserts` on an import, use `with`. Use `paths` without `baseUrl`, and
  `moduleResolution` `bundler` or `nodenext`.
- **File arguments are refused** by `tsc` in a folder that holds a `tsconfig.json`, unless
  `--ignoreConfig` is passed.
- **Version 7.0 ships no programmatic API.** A tool that loads the compiler as a library, such as a
  lint integration, needs the version 6 compatibility package side by side, as the release notes
  describe. Check the tool's support before an upgrade. The alias name is a trap: see
  `[compiler-api]` in `languages/typescript/tooling/static-analysis.md`.

## [style] Imports, errors and switches

Checked by: tsc, under the flags above, except where marked.

- A type-only import says so: `import type { T }`, or `import { fn, type T }` beside a value.
  An import of types only takes the top-level `type`: checked by
  `@typescript-eslint/no-import-type-side-effects`, because `verbatimModuleSyntax` keeps
  `import { type T } from "m"` as a side-effect import.
- Import paths carry the file extension, `.ts` or `.tsx`, where `allowImportingTsExtensions` is
  set for a bundler. Review-only: under `moduleResolution` `bundler` tsc allows the extension but
  does not require it.
- A `catch` variable is `unknown`. Narrow it, for example with `instanceof Error`, before reading
  from it.
- A switch over a union handles every member, so a new member fails the gate until it is
  handled. Checked by: `@typescript-eslint/switch-exhaustiveness-check`. A `default` does not count
  as handling the members it catches.

## [functional-first] Functional first

The language form of `[functional]` in `design/principles.md`.

- Functions and plain data, not classes. A class only where a framework or API requires one, and
  for a specific error type that extends `Error`. Checked by: `no-restricted-syntax`, which refuses
  a class that extends nothing. Whether the class it extends requires a class is review-only.
- `const` bindings. Checked by: `prefer-const`, which refuses a `let` never reassigned. Whether a
  reassigned `let` could be a new `const` is review-only. `readonly`
  on properties and `readonly T[]` for arrays a function must not change: review-only. `readonly`
  is checked at compile time only and is shallow: nested values can still change.
- Return a new object or array instead of changing an argument: spread, `map`, `filter`,
  `toSorted`, `toReversed` and `toSpliced`, which need `lib` ES2023 or later. Checked by:
  `no-param-reassign` with `props: true`, which refuses reassigning a parameter or writing to its
  properties, and `no-restricted-properties`, which refuses `sort`, `reverse` and `splice` on any
  object. A mutating method called on a parameter, such as `push`, is review-only.
- A closed set of values is a union of string literals, not an `enum`. Checked by: tsc, which
  refuses `enum` under `erasableSyntaxOnly`.

## [types] Types

- No `any`. Use `unknown` and narrow it. `any` turns type checking off for that value. Checked by:
  `@typescript-eslint/no-explicit-any`, and the `no-unsafe-*` rules for an `any` that arrives from
  elsewhere.
- Primitive types, never their boxed forms: `string`, not `String`; `object`, not `Object`.
  Checked by: `@typescript-eslint/no-wrapper-object-types`.
- A callback whose result is ignored returns `void`, not `any`. Checked by:
  `@typescript-eslint/no-explicit-any` where `any` is written; otherwise review-only.
- No non-null assertion (`!`) to silence a check. Narrow with a test, or fail with a message that
  says what is missing. Checked by: `@typescript-eslint/no-non-null-assertion`.
- Absence in your own types is an optional property or `undefined`. Under
  `exactOptionalPropertyTypes`, an optional property that may be set to `undefined` declares it:
  `label?: string | undefined`. A platform API that returns `null` is checked against `null`.
  Review-only.

## [naming] Naming

Checked by: `@typescript-eslint/naming-convention`, except where marked.

| Element | Form |
|---|---|
| Type | `PascalCase`, no `I` prefix |
| Function, variable, parameter, property | `camelCase` |
| Function component; a module-level `const` used as a JSX tag, such as a lazy component or a context | `PascalCase` |
| Default or namespace import | `camelCase` or `PascalCase` |
| Any name | no leading or trailing `_` |

- A property key that needs quotes, such as a path or a header, is data, not a name: not checked.
- A renamed named import, `import { a as b }`, is not checked by the rule: review-only.
- **A library that requires a `PascalCase` key,** such as a route object's `Component` or a prop
  that holds a component, fails the rule. Decide once, in the lint config, between allowing
  `PascalCase` properties and a suppression with a reason at each use.
- The no-`I`-prefix check is the pattern `^I[A-Z]`, so it also refuses a name that starts with
  an acronym, such as `IPAddress`. Spell the acronym as a word: `IpAddress`.
- Any function and any module-level `const` may be `PascalCase`: the rule cannot tell a component
  from other code. Using it only for those is review-only.
- Whether a name describes what it does is review-only: see `[review-only-rules]` in
  `tooling/static-analysis.md`.

## [house-style] House style

Choices the language docs leave open, decided once so the code reads as one.

- **Named exports only.** A config file whose tool loads its default export is the exception,
  listed by name in the lint config. Checked by: `no-restricted-exports` with every
  `restrictDefaultExports` option on.
- **`type`, not `interface`.** Checked by: `@typescript-eslint/consistent-type-definitions`.
- **Function declarations at the top level, arrow functions for callbacks.** Checked by:
  `no-restricted-syntax`, which refuses a module-level `const` holding a function, and
  `prefer-arrow-callback`, which refuses a `function` expression passed as an argument. A function
  wrapped in a type assertion or `satisfies` escapes the first: review-only.
- **File names:** `PascalCase` for a file whose main export is a component, `camelCase` for every
  other file. Review-only: neither ESLint nor typescript-eslint has a file-name rule.

## [verify] Verify

- `tsc -b` passes with no error, and `eslint --max-warnings 0` with no finding.
- A deliberate violation of each flag in `[strict-flags]` fails `tsc -b`, and of each rule named
  here fails the lint.
- Each review-only rule was checked by hand in the diff.

## [sources] Sources

- TSConfig reference, typescriptlang.org/tsconfig: each flag in `[strict-flags]`.
- "Announcing TypeScript 6.0" and "Announcing TypeScript 7.0", devblogs.microsoft.com/typescript:
  the defaults, the removed options, file arguments, the missing API and the compatibility
  package.
- Handbook, "Object Types": `readonly` and `ReadonlyArray`.
- Handbook, "Narrowing": exhaustiveness checking with `never`.
- Handbook, "Do's and Don'ts": boxed types, `any` and `unknown`, callback return types.
- TypeScript wiki, "Coding guidelines": the naming table. Written for the compiler's own
  contributors, adopted here as the house convention.
- typescript-eslint.io/rules: `naming-convention`, `consistent-type-definitions`,
  `switch-exhaustiveness-check`, `no-unused-vars`; typescript-eslint.io/users/configs for what
  `strictTypeChecked` holds; /rules/no-import-type-side-effects.
- eslint.org/docs/latest/rules: `no-restricted-exports`, `no-param-reassign`, `prefer-arrow-callback`,
  `no-restricted-syntax`, `no-restricted-properties`, `prefer-const`, `func-style` (not used: it also
  refuses a nested `const` holding an arrow function).
- The house style in `[house-style]` and the `_` ban are house choices, not a source's.
