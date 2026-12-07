# Integration tests in a real browser

Applies when: an integration test of React components, Vitest browser mode, a browser test project, @vitest/browser-playwright, a test in Edge or Chrome, Testing Library in browser mode, vitest-browser-react, user-event, jest-dom, expect.element, MSW in tests, mocking the network, mockServiceWorker.js, the worker script in the build output, worker.start throws, the worker is already started, onUnhandledRequest, onUnhandledFrame, a test helper shared across layers, rendering with translations in a test, a screen test that cannot reach the composition root, "Cannot find element with locator: locator('html')", the second test finds two elements, a test that fails only in a shuffled run
Status: enforced
Builds on: `testing/testing.md`, `languages/typescript/testing/unit.md`

## Index

- [scope] What this suite is
- [project] The browser project
- [render] Rendering and asserting
- [network] The network, mocked at its boundary
- [support] Test support shared across layers
- [verify] Verify
- [sources] Sources

## [scope] What this suite is

- Components, the app's state and its outbound gateway together, in a real browser, with the
  network mocked at its boundary. **This departs from the integration layer in
  `testing/testing.md`,** which runs real infrastructure: the real backend is the end-to-end
  suite's job, so this suite stays fast enough to run on every change and in CI.
- One project in `test.projects`, beside the unit project: see `[config]` in the parent.

## [project] The browser project

- Set `browser.enabled`, `provider: playwright()` from `@vitest/browser-playwright`, and at least
  one entry in `instances`. Checked by: Vitest, which refuses a browser project without them.
- **A branded browser, such as Edge, is a launch channel:** `launchOptions: { channel: "<channel>" }`
  on the provider, which passes it to Playwright's `browserType.launch`. The instance stays
  `browser: "chromium"`, the engine, so failure output is named after the engine. Vitest ignores
  `headless` in `launchOptions`: set `browser.headless`. Checked by: the suite, which fails to
  launch when the channel is not installed.
- Failure screenshots go to `attachmentsDir`, `.vitest/` by default: ignore it in git, and upload
  it from CI on failure. Review-only.

## [render] Rendering and asserting

- **The Vitest docs name `vitest-browser-react` for React.** Their browser-mode pages show no
  example with `@testing-library/react`; they bridge Testing Library and other libraries with
  `page.elementLocator(...)` from `vitest/browser`. Wrap `render`'s `baseElement` with it to query
  with Vitest's locators. Review-only.
- **Testing Library unmounts after each test only where `afterEach` is a global.** With Vitest's
  globals off, call `cleanup` in an `afterEach` in a setup file. Symptom without it: a strict
  query in the next test finds two elements and times out. Checked by: the suite, which fails
  that way.
- Assert on the page with `await expect.element(locator)`: it retries until the matcher passes or
  times out. The DOM matchers are built in, a fork of jest-dom: no jest-dom package. Review-only.
- Interact with `userEvent` from `vitest/browser`, not `@testing-library/user-event`, which the
  docs advise against because it simulates events instead of triggering them. Review-only.
- **"Cannot find element with locator: locator('html')"** from
  `page.elementLocator(document.documentElement)`: assert on the element itself,
  `expect(document.documentElement).toHaveAttribute(...)`, after awaiting what changes it.
- **State a test changes outlives it** in a module the file imports once, such as the app's entry
  module. Read what a test checks right after the import, in the `beforeAll`, so the tests pass
  in any order. Checked by: a run with `--sequence.shuffle`.
- A component that renders nothing distinguishable yet can be replaced with `vi.mock` and a
  stand-in that names it. A stand-in keeps the export's PascalCase name, which a camelCase naming
  rule on object keys refuses: suppress it around the mocks, with the reason. Test the real
  component once it renders something of its own. Review-only.

## [network] The network, mocked at its boundary

- MSW's worker answers the page's requests from handlers, so the outbound gateway runs as in
  production, with the browser's own `fetch` and relative paths: it needs no interface for the
  test. `setupWorker` comes from `msw/browser`, `http` and `HttpResponse` from `msw/http`.
  Review-only.
- Give `test` the worker as a fixture, `auto`, as the MSW recipe does, and reset the handlers
  after each test, so one test's handlers never reach the next. Do not call `stop()`: the docs
  call it unnecessary in the browser. Review-only.
- **MSW 3 throws "the worker is already started"** when a started worker is started again. Start
  it in a `scope: "file"` fixture, and reset handlers in a test-scoped one that depends on it.
  This holds while each browser test file runs in its own module scope, the default isolation.
  Checked by: every file with two tests, which fails otherwise.
- **`onUnhandledFrame: "error"`**, `onUnhandledRequest` renamed in MSW 3: a request no handler
  answers is logged and errored, so the test fails once the failed request reaches an assertion.
  `quiet: true` hides the start message, not that error. Checked by: a test with its handler
  removed, which fails.
- **The worker script:** the `msw/vite` plugin serves it, so no file is copied into the repo. The
  docs say the worker is not written to the build output, but in `worker-only` mode the plugin
  emits it into any client build. Add the plugin to the integration project's `plugins` only,
  never the root's: `vite build` reads the root config, not the projects. Checked by: a CI step after the build that fails when the build
  output holds the worker script.

## [support] Test support shared across layers

- **One folder of test support in the composition root,** for what every layer's integration
  test needs: the network fixture, the cleanup setup file, and a render helper. The architecture
  test allows integration tests, and that folder, to import the test packages, and allows
  integration tests in any layer to import that folder: an exception to the layer rules in
  `web-frameworks/react/design/layers.md`. Checked by: the architecture test.
- **Nothing but an integration test imports that folder.** Imported by app code, it would ship
  the test packages in the build; a unit test runs without the browser it needs. Checked by: a
  forbidden rule in the architecture test, from any file that is neither an integration test nor
  support, to that folder.
- **Translations:** a screen may not import the composition root, so a screen's test cannot start
  the app's translation instance. The render helper starts it, and has the document's `lang` and
  `dir` follow it, as the entry point does: the one allowed way. Passing an instance through the
  library's provider (`[start]` in `web-frameworks/react/design/translation.md`) still needs the
  instance from the composition root. Review-only.
- **The entry point itself:** create its root element, then `await import()` the entry module in
  a `beforeAll`. Its top-level code runs as on page load; the translation instance it registered
  is then the library's module-wide one, which a test reads to change language.

## [verify] Verify

- `vitest run --project <integration project>` passes, also with `--sequence.shuffle`, and each
  test was seen failing when its behaviour broke: see `testing/test-proof.md`.
- Removing the cleanup setup file fails a test; removing a test's handler fails it.
- After `vite build`, the build output holds no `mockServiceWorker.js`; with the plugin moved to
  the root config, the check fails.
- The architecture test fails when app code, or a unit test, imports the test-support folder.

## [sources] Sources

- vitest.dev/guide/browser: the Playwright provider package, the config, `vitest-browser-react`,
  `userEvent` from `vitest/browser` over user-event, the jest-dom fork.
- vitest.dev/config/browser/playwright: `launchOptions`, `headless` ignored there.
- vitest.dev/config/browser: `attachmentsDir`.
- playwright.dev/docs/api/class-browsertype: `channel` in `launch`.
- vitest.dev/guide/browser/component-testing: `page.elementLocator` as the bridge,
  `expect.element`.
- vitest.dev/guide/test-context: the builder `test.extend`, `auto`, `scope: "file"`,
  `onCleanup`.
- testing-library.com/docs/react-testing-library/setup: cleanup needs the `afterEach` global, or a
  manual `cleanup` in a setup file.
- mswjs.io/docs/recipes/vitest-browser-mode and mswjs.io/docs/integrations/vitest: the fixture,
  `resetHandlers`, `worker.use`, no `stop()`.
- mswjs.io/docs/migrations/2.x-to-3.x: `msw/http`, `onUnhandledFrame`, `start()` throws when
  started.
- mswjs.io/docs/integrations/vite: the plugin and its `worker-only` mode.
- Learned in practice, Vitest 5.1 and MSW 3.0 in Edge, and read from their source: the recipe's
  per-test start failing on a file's second test; the `worker-only` plugin emitting the script in
  `generateBundle`; `vite build` ignoring project plugins; the `"error"` strategy erroring the
  frame whatever `quiet` says; the `locator('html')` failure; the cleanup symptom; a test passing
  only in file order.
