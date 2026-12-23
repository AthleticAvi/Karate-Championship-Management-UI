# End-to-end tests against a real backend

Applies when: an end-to-end test, Playwright Test, playwright.config, testing the built UI as the backend serves it, webServer, starting the backend for a test run, reuseExistingServer, port already used, a reused server serves an old build, a readiness URL, readiness answers 401, a test in Edge, channel msedge, a branded browser, playwright install says already installed, forbidOnly, a fresh database per run, generated credentials, a value that differs between workers, process.env in the config, an authorised API call in a test, extraHTTPHeaders, checking font files are served, the browser fetches no font, Node types not installed, page.evaluate needs DOM types, a path rewritten by the shell, shutdown hooks do not run on Windows, parallel worktrees on one port, a preview server moved to the next port, tests pass against the other worktree's build, a click on an aria-disabled button times out, asserting no request was sent, a late favicon request, axe-core, @axe-core/playwright, AxeBuilder, incomplete results, color-contrast needs review, emulating zoom, a scroll position read mid-animation, smooth scrolling in a test
Status: enforced
Builds on: `testing/testing.md`

## Index

- [runner] The runner and the browser
- [types] The config's language, and tests in TypeScript
- [server] Starting the backend
- [isolation] The suite's own data
- [requests] API calls and served files
- [actions] Disabled controls and requests that must not happen
- [accessibility] Axe with Playwright
- [verify] Verify
- [sources] Sources

## [runner] The runner and the browser

- Playwright Test. The config names `testDir` and a `testMatch` for the suite's suffix, so only
  that suffix runs. Review-only.
- A branded browser is a project: `{ ...devices["Desktop Edge"], channel: "msedge" }`. Playwright
  drives the installed one and does not install it by default. Checked by: the suite, which
  fails to launch when the channel is missing.
- **`npx playwright install msedge` installs it over an existing one only with `CI` set.** With
  `CI` unset and the browser present, it prints "is already installed" and returns, unless
  `--force`. On CI, `--with-deps` adds the system packages. Learned from Playwright's source.
- `forbidOnly: !!process.env.CI`, as the docs show, so a focused test never passes the build. A
  suite that never runs on CI sets it always: a CI-only guard would never apply. Checked by:
  Playwright, which fails a run with a focused test.
- Test output, `test-results/` and `playwright-report/`, is ignored in git. Review-only.

## [types] The config's language, and tests in TypeScript

- **The config reads `process.env` and Node's modules.** Where the runtime's types package is not
  a dependency, write it as `playwright.config.js`: see `[single-file-tools]` in
  `languages/typescript/tooling/npm.md`. Lint it as a script with Node globals. Review-only.
- **Where the types package is a dependency,** write `playwright.config.ts` and check it in the tsconfig of the other Node
  files, not the tests', so the tests still compile without Node's types. Name a custom option's
  type on `defineConfig<Options>`, or `use` refuses the key. Checked by: the compiler.
- The tests are TypeScript with a project of their own. **Its `lib` includes the DOM**: a
  callback passed to `page.evaluate` runs in the browser and uses `document`. Checked by: the
  compiler.
- Keep Node APIs out of the test files. Values a test needs from the environment come in as
  options: see `[isolation]`. Checked by: the compiler, with no Node types in the tests' project.

## [server] Starting the backend

- `webServer` runs a command and waits on `url`. One command can build the UI and then start the
  backend, joined with `&&`. `cwd` defaults to the config's folder; `env` inherits the runner's
  environment.
- **Wait on a readiness URL that answers without credentials.** Playwright treats 2xx, 3xx, 400,
  401, 402 and 403 as ready, so a protected URL counts as ready at once, and a readiness endpoint
  that answers 503 until its dependencies are up keeps it waiting. Checked by: the first test,
  which fails when the wait ends early.
- `timeout` defaults to 60 seconds: raise it for a cold build of both sides.
- **Reuse a running server only when it was started with the suite's settings.** The docs show
  `reuseExistingServer: !process.env.CI`, but a reused server is used as it is: one started with
  other data or credentials passes the readiness check and fails the tests. Reuse only when the
  environment names the settings it was started with; otherwise a server already on the port
  fails the run. Checked by: Playwright, which fails a run whose port is taken when reuse is off.
- **A reused server skips the whole command,** so the UI is not rebuilt: rebuild it first, or the
  tests run the old build.
- **A fixed port collides when suites run in parallel worktrees.** Some preview servers move to
  the next free port without failing, while the suite waits on the configured one, which the
  other worktree's server answers: the tests pass against the other build. Derive the port from
  the checkout folder, a small hash of its path into a port range, with an environment override.
- Playwright kills the process group when the run ends. On Windows it runs `taskkill /T /F`, so
  the server's shutdown hooks never run, and `gracefulShutdown` is ignored. Check that nothing
  still listens on the port afterwards.
- **Build a file URL with `new URL("<folder>/", import.meta.url).href`,** not by hand: it is
  absolute, percent-encodes spaces and keeps the trailing slash. A POSIX-looking path typed into a
  shell can be rewritten on its way to a Windows program: Git Bash turned `/dist/` into a folder
  under its own install.

## [isolation] The suite's own data

- **A fresh database and a generated first account per run,** passed to the backend in
  `webServer.env`, so the suite never reads or writes anyone's data. The run's database stays
  behind unless something drops it. Review-only.
- **The config is loaded by the runner and again by each worker.** A value generated in it differs
  per process, so the backend's account and the tests' would not match. Store it in `process.env`
  with `??=`: the workers inherit the runner's environment and keep its value. Global setup
  cannot replace this: `webServer.env` is read when the config loads. Checked by: an authorised
  call, which answers 401 when the values differ.
- **Hand values to tests as an option fixture:** `base.extend` with `[default, { option: true }]`,
  set in the config's `use`, read from the test's arguments. Checked by: the compiler, which
  refuses an option the fixture does not declare.

## [requests] API calls and served files

- The `request` fixture uses `baseURL` and `extraHTTPHeaders` from the config. For a call with its
  own credentials, open `playwright.request.newContext({ baseURL, extraHTTPHeaders })` and
  `dispose()` it, in `finally` for one test or `afterAll` for a file. Assert the status and the
  JSON body, the serialised form. Review-only.
- **A path the server must refuse:** assert the exact status it answers.
- **The browser fetches a font only when text uses it.** To check every font file is served, load
  each face from `document.fonts` in `page.evaluate`, and record the responses whose
  `resourceType()` is `font`: every face `loaded`, every response 200, one per face. This assumes
  one file per face, as a subset per face is.

## [actions] Disabled controls and requests that must not happen

- **A click on a button marked `aria-disabled="true"` waits until it times out.** Actionability
  waits for the element to be enabled, and `aria-disabled` counts. To test what a click on it
  does, click with `force: true`.
- **To assert nothing was sent, filter requests by URL.** The browser fetches the favicon late, so
  a count of all requests is not zero even when the page sent nothing.

## [accessibility] Axe with Playwright

- Builds on `[accessibility]` in `design/web-ui.md`.
- `@axe-core/playwright`: `new AxeBuilder({ page }).analyze()`. Fail on `violations`, and on
  `incomplete` entries with id `color-contrast` until each is checked by hand.
- Zoom: `page.setViewportSize({ width: 640, height: 400 })` for a 1280x800 project.
- Focus: press Tab per control and read `document.activeElement`'s outline colour and box in
  `page.evaluate`; check `document.elementFromPoint` at its centre returns it, not the header.
- **Emulate reduced motion before measuring where a scroll ended.** With smooth scrolling, a
  position read after the element first enters the viewport is a frame on the way.
- **To test the fallback font, block every font format,** `.woff2` and `.woff`: block one and the
  browser fetches the other and draws the web font anyway.
- **Run layout-shift and fallback-font tests on Linux too.** CI's Linux has other local fonts, so a
  test that passes on Windows can fail there. For a quick check, use Playwright's Docker image
  against a build served from the host; Vite preview refuses `host.docker.internal`, so use the
  host's IPv4 address from `getent ahostsv4`.
- Learned in practice.

## [verify] Verify

- The suite passes from a clean start, with no server running, and nothing listens on the
  backend's port afterwards.
- With a server on the port and no reuse settings, the run fails; with them, it reuses the server.
- A focused test fails the run.
- Each test was seen failing when its behaviour broke: see `testing/test-proof.md`.
- An authorised call with a wrong password fails the suite.

## [sources] Sources

- playwright.dev/docs/test-webserver: the options, the ready statuses, `reuseExistingServer`,
  the process group, `gracefulShutdown` on Windows, `env` inheriting `process.env`.
- playwright.dev/docs/browsers: the Edge project, `channel`, `playwright install msedge`,
  `--with-deps`.
- playwright.dev/docs/api/class-testconfig: `forbidOnly`.
- playwright.dev/docs/test-parameterize: option fixtures, `use`, environment variables from the
  command line.
- playwright.dev/docs/test-global-setup-teardown: `process.env` from global setup reaching tests.
- playwright.dev/docs/api-testing: what the `request` fixture respects, `newContext`, `dispose`.
- Learned in practice, Playwright 1.65 on Windows, and read from its source: workers inheriting
  `process.env` set in the config, `install` returning early without `CI`, `taskkill /T /F`, the
  server and its child process gone after the run, the path rewritten by Git Bash.
- Learned in practice: a preview server moving to the next port while a parallel suite waited on
  the configured one; a click on an `aria-disabled` button timing out; a late favicon request.
