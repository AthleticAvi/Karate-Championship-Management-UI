# TypeScript coding standards

Applies when: writing or reviewing any TypeScript source; tsconfig compiler flags; strict mode; naming; imports and exports; any or unknown; null or undefined; enum; readonly; a type error or a removed option after a compiler upgrade; a tool that needs the compiler API
Status: enforced
Scope: language level only. Framework rules live with the framework.
Builds on: `standards/standards.md`, `[functional]` in `design/principles.md`

## Index

- [checks] What checks each rule
- [strict-flags] The strict flags and why
- [defaults] Version 6 defaults, version 7 errors
- [style] Style the compiler decides
- [functional-first] Functional first
- [types] Types
- [naming] Naming
- [verify] Verify
- [sources] Sources

## [checks] What checks each rule

- **tsc:** the compiler flags in `[strict-flags]`, and every rule this file marks "Checked by:
  tsc". A violation fails `tsc -b`.
- **Review-only:** every other rule in this file, until a linter owns it. When one does, name the
  rule here and drop it from the review list.

## [strict-flags] The strict flags and why

Every tsconfig that type-checks source sets these. Checked by: tsc.

| Flag | Catches |
|---|---|
| `strict` | The strict family: implicit `any`, unchecked `null` and `undefined`, unsound function types, `catch` variables typed `any`, and the rest of the family |
| `noUncheckedIndexedAccess` | An index or record read typed as always present: it adds `undefined` to it |
| `exactOptionalPropertyTypes` | `undefined` assigned to an optional property: the property is the declared type or absent |
| `verbatimModuleSyntax` | A type imported without `type`. Imports without `type` stay, those with it are dropped, so a single-file transpiler emits the same code |
| `isolatedModules` | Code a single-file transpiler cannot compile alone. On by default under `verbatimModuleSyntax`; bundlers ask for it by name |
| `erasableSyntaxOnly` | Syntax with runtime meaning: `enum`, a `namespace` with code, class parameter properties, `import =` and `export =`, `<T>value` assertions |
| `noUnusedLocals`, `noUnusedParameters` | Dead locals and parameters. A parameter starting with `_` is exempt |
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
  describe. Check the tool's support before an upgrade.

## [style] Style the compiler decides

Checked by: tsc, under the flags above, except where marked.

- A type-only import says so: `import type { T }`, or `import { type T }`.
- Import paths carry the file extension, `.ts` or `.tsx`, where `allowImportingTsExtensions` is
  set for a bundler. Review-only: under `moduleResolution` `bundler` tsc allows the extension but
  does not require it.
- A `catch` variable is `unknown`. Narrow it, for example with `instanceof Error`, before reading
  from it.
- A switch over a union is exhaustive: its `default` assigns the value to `never`, so a new member
  fails the build until it is handled. Writing that `default` is review-only; tsc then checks it.

## [functional-first] Functional first

The language form of `[functional]` in `design/principles.md`. Review-only, except where marked.

- Functions and plain data, not classes. A class only where a framework or API requires one, and
  for a specific error type that extends `Error`.
- `const` bindings. `readonly` on properties and `readonly T[]` for arrays a function must not
  change. `readonly` is checked at compile time only and is shallow: nested values can still
  change.
- Return a new object or array instead of changing an argument: spread, `map`, `filter`, and
  `toSorted`, which needs `lib` ES2023 or later.
- A closed set of values is a union of string literals, not an `enum`. Checked by: tsc, which
  refuses `enum` under `erasableSyntaxOnly`.

## [types] Types

Review-only.

- No `any`. Use `unknown` and narrow it. `any` turns type checking off for that value.
- Primitive types, never their boxed forms: `string`, not `String`; `object`, not `Object`.
- A callback whose result is ignored returns `void`, not `any`.
- No non-null assertion (`!`) to silence a check. Narrow with a test, or fail with a message that
  says what is missing.
- Absence in your own types is an optional property or `undefined`. Under
  `exactOptionalPropertyTypes`, an optional property that may be set to `undefined` declares it:
  `label?: string | undefined`. A platform API that returns `null` is checked against `null`.

## [naming] Naming

Review-only.

| Element | Form |
|---|---|
| Type, interface | `PascalCase`, no `I` prefix |
| Function, variable, property | `camelCase` |
| Private member | no `_` prefix |

## [verify] Verify

- `tsc -b` passes with no error.
- A deliberate violation of each flag in `[strict-flags]` fails `tsc -b`.
- No `any`, `class` or `!` assertion in the diff without a reason.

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
