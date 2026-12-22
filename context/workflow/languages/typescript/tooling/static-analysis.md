# TypeScript static analysis

Applies when: configuring tsc, Prettier, ESLint or typescript-eslint, eslint.config, a lint rule for a standard, strictTypeChecked, type-aware linting, projectService, tsconfigRootDir, a JavaScript file in a TypeScript repo, a rule both tsc and ESLint report, eslint-config-prettier, a compiler upgrade breaking the linter, a .prettierignore, a lint rule that only warns, linting CSS, Stylelint, a raw color or size in a stylesheet, refusing physical properties
Status: enforced
Builds on: `tooling/static-analysis.md`

## Index

- [owners] What each tool owns
- [prettier] Prettier
- [eslint] ESLint
- [css-lint] Stylelint
- [presets] Presets are not stable
- [compiler-api] A compiler without an API
- [verify] Verify
- [sources] Sources

## [owners] What each tool owns

| Tool | Owns |
|---|---|
| Prettier | Layout, alone |
| tsc, flags in `[strict-flags]` of `languages/typescript/standards/standards.md` | Types, and every rule a flag checks |
| ESLint with typescript-eslint | Naming, structure, forbidden constructs, unused code, exhaustive switches, the project's own rules |
| Stylelint, where the repo has stylesheets | Raw values, physical properties and class names in CSS |
| The test runner's coverage | Coverage |

Each overlap has one owner, and the other tool's config turns its half off:

- Unused locals and parameters: ESLint, as typescript-eslint recommends. Drop `noUnusedLocals`
  and `noUnusedParameters` from every tsconfig.
- Switch fallthrough: tsc, with `noFallthroughCasesInSwitch`. Turn off the core rule
  `no-fallthrough`, which the recommended presets leave on.
- Type-only imports: tsc, with `verbatimModuleSyntax`. One gap it leaves: it keeps
  `import { type A } from "m"` as a side-effect import. `@typescript-eslint/no-import-type-side-effects`
  closes it.
- Layout: Prettier. `eslint-config-prettier` goes last in the ESLint config, so it turns off
  every layout rule the presets before it turned on.

## [prettier] Prettier

- An empty config file, `{}`, which its docs recommend so editors find it. No options: see
  `[one-job-per-tool]` in `tooling/static-analysis.md`.
- It follows the `.gitignore` in the folder it runs from. `.prettierignore` lists only what git
  tracks but Prettier must leave alone: a lock file another tool writes, or a folder a library
  owns.
- It formats Markdown, YAML and JSON too: root docs, CI workflows and configs included.

## [eslint] ESLint

- The config is `eslint.config.js`. A `.ts` config needs `jiti`, or Node's type stripping behind
  an unstable flag.
- Use `defineConfig` from `eslint/config`. Read `.gitignore` with `includeIgnoreFile` from the
  same module instead of copying its patterns into `globalIgnores`. Pass an absolute path and
  `gitignoreResolution: true`, so its patterns resolve from the ignore file's folder, as git
  reads them, not from the config's.
- Type-aware linting: `parserOptions.projectService: true`. Every linted `.ts` file must be in a
  tsconfig, or the parser reports it. Set `tsconfigRootDir: import.meta.dirname` explicitly: the
  default, the config file's folder, is lost when npm installs the parser more than once, and the
  parser then falls back to the working directory without a word.
- Scope the typed presets to `**/*.{ts,tsx}`. A `.js` file in no tsconfig, the config included,
  gets its runtime's globals, for example `globals.nodeBuiltin` for a Node ES module, and
  `disableTypeChecked` if a typed preset reaches it.
- Run with `--max-warnings 0`. Several preset rules are set to warn, and only this makes them
  fail the gate.
- Flat config replaces a rule's options, never merges them. Put every selector of a rule such as
  `no-restricted-syntax` in one entry, or the later entry silently drops the earlier ones.
- Set a core rule the standards rely on explicitly, even if a preset sets it: typescript-eslint's
  overlay turns on `prefer-const` for `.ts` and `.tsx` only.

## [css-lint] Stylelint

Stylelint, run over every stylesheet, in the gate with `--max-warnings 0`.

- **Its Node floor moves with its major version.** Version 18 needs a newer Node 24 than version
  17 does: check its `engines` against the repo's floor before choosing.
- **Logical properties** come from a plugin, such as `stylelint-plugin-logical-css`, with its
  three rules for properties, keywords and units.
- **No raw value** needs no plugin: `color-no-hex`, `color-named: "never"`,
  `function-disallowed-list` for the color functions, and `unit-disallowed-list` for absolute and
  font-relative lengths, all four turned off in `overrides` for the base values file.
  `unit-disallowed-list` also reaches media queries, where `var()` cannot be used:
  allow the unit there with `ignoreMediaFeatureNames`.
- **Class names:** `selector-class-pattern`.
- It does not read `.gitignore` by itself: pass `--ignore-path .gitignore`, and quote the glob so
  the shell does not expand it.

## [presets] Presets are not stable

- typescript-eslint's `strictTypeChecked` and `disableTypeChecked` are not covered by semantic
  versioning: a minor release can add rules or change options.
- This breaks `[vendor-the-ruleset]`, deliberately: the preset is code in a package, not a
  ruleset file to copy, and an exact pin makes every upgrade a diff. The upgrade PR runs the full
  lint and lists the rules the new version added before the pin moves.

## [compiler-api] A compiler without an API

- Version 7 of the compiler ships no programmatic API, and typescript-eslint loads the compiler
  as a library. Install the version 6 API package under the name `typescript`, which the linter
  imports, and version 7 under an alias, whose `tsc` runs the type check.
- **The alias name is a trap.** typescript-estree declares an optional peer `@typescript/native`
  for its own experimental backend. An alias of that name, as the compiler's release notes
  suggest, fails that peer range: see `[aliases]` in `languages/typescript/tooling/npm.md`.
- **Two `tsc` binaries.** The version 6 package installs a version 6 compiler that also ships
  `tsc`. Run the version 7 compiler by its path in the scripts, and check `tsc --version`.
- typescript-eslint declares its supported compiler range as a peer. Check it before any compiler
  upgrade.

## [verify] Verify

- A deliberate violation of each rule the standards file names fails `npm run lint`.
- `npm ls` exits 0, and the type-check script reports the intended compiler version.
- No category in `[owners]` is checked by two tools.

## [sources] Sources

- prettier.io/docs/install and /ignore: the empty config, `.gitignore`, `.prettierignore`;
  eslint-config-prettier's README: the flat config, last in the array.
- eslint.org/docs/latest/use/configure/configuration-files and /ignore: file names, `jiti`,
  `defineConfig`, `globalIgnores`, `includeIgnoreFile`, `gitignoreResolution`;
  /use/command-line-interface: `--max-warnings`; /use/configure/rules: options replaced.
- stylelint.io/user-guide/cli: `--ignore-path`, `--max-warnings`; /user-guide/configure: `overrides`;
  /user-guide/rules: the rules named above. The README of stylelint-plugin-logical-css.
- typescript-eslint.io/getting-started/typed-linting, /packages/parser (`projectService`,
  `tsconfigRootDir`), /users/configs (`strictTypeChecked`, `disableTypeChecked`, semver),
  /rules/no-unused-vars (the FAQ on the compiler flags), /rules/no-import-type-side-effects,
  /users/dependency-versions.
- "Announcing TypeScript 7.0", devblogs.microsoft.com/typescript: no API, the version 6 package,
  the npm aliases.
- Learned in practice: the alias clash, seen in typescript-estree's `peerDependencies` and in
  `npm ls`; the lost `tsconfigRootDir` default, seen in the parser's source; the second `tsc`,
  from the version 6 package's own dependency.
