# Architecture test with dependency-cruiser

Applies when: an architecture test, layer rules, what a folder may import, dependency-cruiser, depcruise, .dependency-cruiser.js, not-in-allowed, no-orphans, no-circular, a type-only import missed by the architecture test, an import of a package not seen, JSX in a layer that may not use React, a file in no layer, a cycle between modules, known violations, a baseline
Status: enforced
Builds on: `tooling/static-analysis.md`, `design/layers.md`

## Index

- [allowlist] The `[may-call]` matrix is the `allowed` list
- [no-layer] A file in no layer fails
- [types] Type-only imports are invisible by default
- [jsx] JSX is an import no rule sees
- [packages] Packages: follow none, exclude none
- [cycles] Cycles
- [baseline] Code that already fails: known violations
- [run] Config and command
- [verify] Verify
- [sources] Sources

## [allowlist] The `[may-call]` matrix is the `allowed` list

- Write each `[may-call]` row of the layer READMEs as one `allowed` rule. A dependency that
  matches no `allowed` rule is reported as `not-in-allowed`. A list of `forbidden` rules only
  catches what someone thought to forbid.
- **Set `allowedSeverity: "error"`.** The default is `warn`, and the exit code counts errors
  only: a broken boundary prints a warning and the gate stays green.
- Paths are regular expressions on forward-slash paths, not globs: `^src/feature/`, not
  `src/feature/**`.
- A layer using its own files is one rule with a group: `from: { path: "^src/(a|b)/" }`,
  `to: { path: "^src/$1/" }`.
- Name packages in the matrix too, by their resolved path: `^node_modules/<package>/`. Then a
  layer that imports a transport or UI library it should not fails like a wrong-way import.
  That path is npm's flat layout; a package manager that installs elsewhere needs its own
  pattern.
- A layer allowed "everything" is allowed every layer folder and the runtime dependencies
  (`dependencyTypes: ["npm"]`), not `to: {}`, which also lets it import a file in no layer.
- A unit test is in its layer's row. Allow the test runner from the test suffix only:
  `from: { path: "[.]test[.]tsx?$" }`.
- Tooling outside the layers, such as config files and repo scripts, gets its own rows, so
  every scanned file sits in one.
- Each README row and its rule change together, and the README names the config as its check.
  Review-only.

## [no-layer] A file in no layer fails

Three cases, each caught by a different rule:

| The stray file | Caught by |
|---|---|
| Imports anything | `not-in-allowed`: no `allowed` rule starts from its path |
| Is imported by a layer | `not-in-allowed`: no rule lets that layer reach its path |
| Neither | a `forbidden` rule with `from: { orphan: true }` |

- The orphan rule also catches dead code. Exempt only a file its tool loads by name, such as a
  dot-file config at the root: `pathNot: ["^[.][^/]+[.]js$"]`. Which files are exempt is
  review-only.
- An ambient declaration file (`*.d.ts`), a global stylesheet or an asset imported from the
  composition root is also a file in no layer. Give it a layer folder or its own row.

## [types] Type-only imports are invisible by default

- `tsPreCompilationDeps` defaults to `false`: a dependency that disappears in compilation, such
  as `import type`, is not reported. A layer that imports only types from another passes
  unseen. Set it to `true`.
- To allow types and nothing else, match the dependency type: `dependencyTypes: ["type-only",
  "type-import"]`. `type-only` is `import type` and `import { type A }`; `type-import` is a type
  written as `import("./a").A`. A value import from the same module is a separate dependency
  and still fails.
- **Two gaps the linter closes.** `import { type A } from "m"` keeps a side-effect import at run
  time under `verbatimModuleSyntax`, and `import f, { type A }` is read as type-only although
  `f` is a value. The lint rule against type-import side effects closes the first (see
  `[owners]` in `languages/typescript/tooling/static-analysis.md`); a lint rule refusing default
  exports in the target layer closes the second.

## [jsx] JSX is an import no rule sees

- With the automatic JSX runtime, `<p />` compiles to an import of `react/jsx-runtime` that is
  not in the source. A `.tsx` file in a layer that may not use React shows no edge to React.
- Refuse `.tsx` files in those layers: a `forbidden` rule from their `.tsx` paths, a second to
  them, and the orphan rule for one that does neither. JSX is a syntax error in a `.ts` file, so
  the extension is a sound proxy.

## [packages] Packages: follow none, exclude none

- `doNotFollow: { path: "^node_modules/" }` stops the crawl at a package but keeps the package
  as a dependency, so a rule can name it.
- `exclude` drops a module from the cruise entirely, with every dependency on it. Excluding
  `node_modules` makes every package import vanish, and the package rows check nothing.
- Resolve through `exports`: set `enhancedResolveOptions.exportsFields: ["exports"]` and
  `conditionNames`. Without them a package that has only `exports` does not resolve, and the
  dependency shows its bare name instead of a `node_modules` path. Which file it resolves to
  follows the order of the package's own `exports` keys.
- An import that resolves to nothing fails as `not-in-allowed`, which points at the matrix.
  A `forbidden` rule with `to: { couldNotResolve: true }` names the real cause.

## [cycles] Cycles

- `forbidden`, `from: {}`, `to: { circular: true }`, severity `error`. It reports the cycle's
  path.
- With `tsPreCompilationDeps: true` a cycle through type-only imports counts too. Exempting it
  takes `viaOnly: { dependencyTypesNot: ["type-only"] }`: an architecture decision, not a
  how-to.

## [baseline] Code that already fails: known violations

- Rules the code passes stay strict, with no baseline.
- Adopting a rule on code that breaks it: `depcruise --baseline` writes the violations to
  `.dependency-cruiser-known-violations.json`, and the gate runs with `--ignore-known`, so only
  new ones fail. `--baseline-mode shrink-only` removes the fixed ones and adds none: the record
  only shrinks, as `[architecture-rules]` in `tooling/static-analysis.md` asks.

## [run] Config and command

- The config is found at the root without `--config` under `.dependency-cruiser` with any of
  `.js`, `.cjs`, `.mjs`, `.ts`, `.cts`, `.mts` or `.json`. In a `"type": "module"` package a
  `.js` config is an ES module with a default export; if the lint config refuses default
  exports, list it with the other tool configs.
- `--init oneshot` writes a commented starting config without questions, as `.cjs` in a module
  package.
- `depcruise .` from the root, with `exclude` for build output and folders another tool owns.
  The default `err` reporter prints only a summary when clean.
- The exit code is the number of `error` violations, so the gate script needs nothing more.
- `skipAnalysisNotInRules: true`, as the options reference recommends, skips analysis no rule
  asks for.

## [verify] Verify

- Each `[may-call]` row was proven: a wrong-way import, a value import where only types are
  allowed, a package a layer may not use, a `.tsx` file in a layer without React, a cycle, and
  a stray file in each case of `[no-layer]` each fail the gate.
- `depcruise . -T text` lists the package dependencies with `node_modules` paths, not bare
  names.

## [sources] Sources

- github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md: `forbidden`,
  `allowed`, `not-in-allowed`, `allowedSeverity` defaulting to `warn`, regular expressions not
  globs, group matching with `$1`, `circular`, `viaOnly`, `orphan`, `dependencyTypes` with
  `npm`, `type-only` and `type-import`, `couldNotResolve`.
- The same folder, options-reference.md: `doNotFollow` against `exclude`,
  `tsPreCompilationDeps`, `enhancedResolveOptions` with `exportsFields`,
  `skipAnalysisNotInRules`.
- The same folder, cli.md, and `depcruise --help`: default config names, `--init`, the `err`
  reporter, the exit code, `--baseline`, `--ignore-known`, `--baseline-mode`.
- The config `--init oneshot` writes: the orphan rule's dot-file exemption, the `.cjs` name.
- Learned in practice, version 18.9: an excluded `node_modules` hides package edges; a package
  with only `exports` stays unresolved without `exportsFields`; `to: {}` lets a layer import a
  file in no layer; an unresolved import also fails as `not-in-allowed`; JSX shows no edge;
  `import f, { type A }` is read as type-only.
