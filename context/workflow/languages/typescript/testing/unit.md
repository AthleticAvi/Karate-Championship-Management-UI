# Unit testing

Applies when: writing a unit test, configuring Vitest, test file suffix, test environment, a second test suite, Vitest projects, --project, an integration test running in Node, coverage, a coverage threshold, an untested file missing from the coverage report, a config file changed by a test run, Configuration file is too complex
Status: enforced
Builds on: `testing/testing.md`

## Index

- [config] One config for build and tests
- [shape] Test shape
- [coverage] Coverage
- [verify] Verify
- [sources] Sources

## [config] One config for build and tests

- Vitest reads the Vite config. Put its options under `test` there, with
  `/// <reference types="vitest/config" />` at the top, or an import from `vitest/config`, which
  brings the same types: with both, the triple-slash lint rule refuses the reference. A separate
  `vitest.config.*` takes priority and replaces the Vite config for tests.
- Declare the suite mapping in `include`, by suffix: `*.test.ts` for the unit suite. The
  default also takes `.spec.` names.
- Declare `environment: "node"`, the default, so the config says the suite has no DOM. A test
  that needs one belongs to another suite.
- **With a second suite, each suite is an inline project** in `test.projects`, with its own
  `name`, `include` and environment; run one with `--project <name>`. Since Vitest 5 an inline
  project extends the root config by default, plugins included; `name` is never inherited.
- **The unit suffix also matches a longer one,** such as `*.int.test.ts`: exclude it from the
  unit project, or that test runs in Node and fails, or passes for the wrong reason. Setting
  `exclude` replaces the default, so spread `configDefaults.exclude` into it. Review-only: see
  `[verify]`.

## [shape] Test shape

- The test's name is its string title. `test` and `expect` are imported from `vitest`: globals
  are off by default.
- `test.each` runs one behaviour over several inputs. Each input must depend on the behaviour:
  an input that passes without it proves nothing.

## [coverage] Coverage

- **Coverage is root-only,** for the whole run: run the unit project alone with `--coverage`, so
  no other suite starts or counts. Exclude test-support folders from it.
- Provider `v8`. Set `coverage.include` to the source the suite owns. Without it, only files a test
  imports are measured, so a file with no test at all is invisible and coverage reads high.
- Exclude test files and declaration files. Leave out files the suite cannot run, such as UI
  components in a Node environment, and say where they are tested instead.
- **The floor only rises.** Set `coverage.thresholds` to the measured values, and
  `autoUpdate: (threshold) => Math.floor(threshold)`. A run that beats a threshold rewrites the
  config file with the new floor.
- That rewrite is a change to a tracked file: commit it with the work that raised coverage. CI
  rewrites its own checkout and discards it, so a floor never committed never rose.
- The rewrite edits only `export default { test }`, `defineConfig({ ... })`, an arrow returning an
  object directly, or `mergeConfig`. A block-bodied config function fails with "Configuration
  file is too complex": return the object directly and move the logic into named functions.

## [verify] Verify

- `npm run test:coverage` passes, and lists every source file in `coverage.include`, tested or not.
- `vitest list --project <unit project>` lists no file of another suite's suffix.
- An uncovered function added to an included file fails the thresholds.
- Each test was seen failing when its behaviour broke: see `testing/test-proof.md`.

## [sources] Sources

- vitest.dev/guide: the default `.test.` and `.spec.` names.
- vitest.dev/config: `test` in the Vite config, the types reference, `vitest.config` priority,
  `mergeConfig`, `environment`, `globals`.
- vitest.dev/guide/projects: inline projects, `name` not inherited, `coverage` root-only,
  `--project`. Extending the root config by default since 5.0: Vitest's source and its warning.
- vitest.dev/config/exclude: `configDefaults.exclude`, replaced when set.
- vitest.dev/config/coverage: `provider`, `include` defaulting to imported files,
  `thresholds`, `autoUpdate` as a function.
- Learned in practice: the shapes `autoUpdate` can edit, read from Vitest's source and its error.
