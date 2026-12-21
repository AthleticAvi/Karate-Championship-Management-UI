# npm

Applies when: the gate command, npm scripts, npm ci, a lock file, engines, ERESOLVE, a peer dependency range, overrides, legacy-peer-deps, an npm alias, npm ls invalid, two packages providing the same binary, prepare, git hooks from npm, running a .ts file with node, type stripping, a repo script needing Node types, npm audit, an advisory failing a build
Status: enforced
Builds on: `tooling/static-analysis.md`, `git/hooks.md`

## Index

- [gate] One script is the gate
- [peers] A peer range that excludes the version you need
- [aliases] Aliases and binaries
- [hooks] Hooks from npm
- [single-file-tools] Repo scripts run by Node
- [audit] The audit runs outside the gate
- [verify] Verify
- [sources] Sources

## [gate] One script is the gate

- One npm script, `verify`, runs every gate in the order `[gate-order]` in
  `tooling/static-analysis.md` gives, joined with `&&` so the first failure stops it. CI runs the
  same scripts, one job per concern.
- `npm test` runs the unit suite only.
- Install in CI with `npm ci`. It fails when the lock file and `package.json` disagree, and never
  writes either.
- Pin the formatter exactly: a patch release can change its output. Pinning every dependency,
  with `save-exact` in `.npmrc`, is a house choice that makes each upgrade a visible diff.
- Set `engines.node` to the lowest version the repo's tools need, with `engine-strict` in
  `.npmrc` so `npm install` refuses an older one. Keep CI's Node version file in step with it.

## [peers] A peer range that excludes the version you need

- An install that fails with `ERESOLVE` names the package whose peer range is too narrow.
- Never `--legacy-peer-deps` or `--force`: the first ignores every peer range in the tree, the
  second removes npm's protections in general.
- An `overrides` entry in the root `package.json`, nested under that package, points the peer at
  the project's own pin: `{ "<package>": { "<peer>": "$<peer>" } }`. The npm docs define `$` and
  nesting but do not say overrides reach peer dependencies; with npm 11 they do, and `npm ls`
  then exits 0.
- An override only silences the range check. Prove the package works: run the full gate and see
  one of its rules fail on a deliberate violation. Give the reason in the PR, and drop the entry
  when the package's own range catches up.

## [aliases] Aliases and binaries

- **An alias may take a name a dependency reserves.** A package can declare an optional peer
  under a scoped name, and an alias installed under that name is then a wrong version of it:
  `npm ls` reports `invalid`, and npm may install the dependent package several times. Check
  `npm ls` after adding an alias, and pick a name no dependency declares.
- **Two packages can provide the same binary.** `node_modules/.bin/<name>` then links to one of
  them by install order, and a later install can switch it without a word. Where it matters, run
  the binary by its path in the script: `node node_modules/<package>/bin/<name>`.

## [hooks] Hooks from npm

- `"prepare": "git config core.hooksPath hooks || exit 0"` points git at the versioned hooks
  folder. `prepare` runs after `npm install` with no package arguments and after `npm ci`, so a
  fresh clone gets the hooks with its first install. `|| exit 0` keeps an install outside a git
  checkout working, in `sh` and in `cmd.exe`, the script shell on Windows.
- A hook that runs an npm binary checks it is installed first, and warns and exits 0 when not.

## [single-file-tools] Repo scripts run by Node

- Node 24 runs a `.ts` file directly: it strips the types and does not type-check. Only erasable
  syntax runs, imports need the file extension, a type-only import needs `type`, and
  `tsconfig.json` is not read. In the tsconfig that checks the scripts, `erasableSyntaxOnly` and
  `verbatimModuleSyntax` hold `tsc` to the first two, and `module: nodenext` with
  `allowImportingTsExtensions` to the extensions.
- Node refuses to strip types inside `node_modules`.
- Keep the decision in a pure `.ts` module with unit tests, and the script a thin shell that
  reads input, calls it and sets the exit code: see `[functional]` in `design/principles.md`.
- A script's runtime APIs need the runtime's types package, at the runtime's major version, in
  the tsconfig `types`. Never hand-write a stand-in: a declaration file without imports is
  global, so it reaches every file in that tsconfig. Where the package may not be installed,
  write the thin shell as `.js`, which imports the `.ts` module and is linted without type
  information, and accept that the shell is not type-checked.
- **A shell turned `.ts` pulls what it imports into the strict type check,** code a library owns
  included, which may not pass the flags. Keep that shell `.js`, with the reason in it. It also
  enters a coverage `include` of `.ts` files: exclude the shells by name.

## [audit] The audit runs outside the gate

- `npm audit --audit-level=high` fails on a high or critical advisory. Lower levels are reported
  but do not fail it.
- Run it as its own script and its own CI job, never inside `verify` or a hook. A new advisory
  appears without any change to the repo: inside the gate it would turn an unrelated commit red.
- It checks `devDependencies` too, unless `NODE_ENV` is `production`.

## [verify] Verify

- `npm run verify` from a clean checkout after `npm ci` matches CI.
- `npm ls` exits 0.
- `git config core.hooksPath` prints `hooks` after `npm install`.
- A deliberate violation of each gate fails `npm run verify` at that gate.

## [sources] Sources

- docs.npmjs.com/cli/v11/using-npm/scripts: when `prepare` runs, the `npm ci` lifecycle,
  `cmd.exe` as the script shell on Windows.
- docs.npmjs.com/cli/v11/using-npm/config: `legacy-peer-deps`, `force`, `engine-strict`,
  `save-exact`.
- docs.npmjs.com/cli/v11/commands/npm-audit: `--audit-level`, exit codes, `omit`.
- docs.npmjs.com/cli/v11/commands/npm-ci: fails on a mismatch, writes no lock file.
- docs.npmjs.com/cli/v11/configuring-npm/package-json, `overrides`: `$` references and nesting.
- nodejs.org/docs/latest-v24.x/api/typescript.html: type stripping, its limits, `node_modules`.
- prettier.io/docs/install: an exact pin, because a patch release can change formatting.
- Learned in practice, not from the docs: overrides reaching a peer, the alias that takes a
  reserved peer name, and two packages linking the same binary.
