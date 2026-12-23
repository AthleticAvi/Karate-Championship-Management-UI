# Integration tests in a real browser

Applies when: an integration test of React components, Vitest browser mode, a browser test project, @vitest/browser-playwright, a test in Edge or Chrome, vitest-browser-react, Testing Library in browser mode, cleanup between tests, user-event, jest-dom, expect.element, MSW in tests, mocking the network, mockServiceWorker.js, the worker script in the build output, worker.start throws, the worker is already started, onUnhandledRequest, onUnhandledFrame, a test helper shared across layers, rendering with translations in a test, a screen test that cannot reach the composition root, "Cannot find element with locator: locator('html')", the second test finds two elements, a test that fails only in a shuffled run, a test that fails only on a busy or slow machine, a button detached from the DOM during a click, typing that lands in the wrong form, toHaveTextContent, toMatchTextContent, test.for, page.viewport, an element "not visible" in a narrow test page, port 23315 already in use, toMatchScreenshot, comparing pictures before and after a style change, a storage event that never fires in a test, tests sharing localStorage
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

- **Render with `vitest-browser-react`, which the Vitest docs name for React.** `await
  render(ui)` returns the locators themselves, so no bridge from another testing library.
  Review-only.
- **It unmounts before each test, not after,** and registers that hook when imported, so no setup
  file and no `globals` are needed. The last test's tree stays on the page for inspection. A
  helper that renders must import `render` from the package's main entry: the `/pure` entry
  registers nothing, and a strict query in the next test then finds two elements and times out.
  Checked by: the suite, which fails that way.
- **Where `@testing-library/react` stays:** it cleans up by itself only where `afterEach` is a global.
  With Vitest's globals off, call `cleanup` in an `afterEach` in a setup file, and wrap `render`'s
  `baseElement` with `page.elementLocator(...)` from `vitest/browser`. Checked by: the suite, which
  finds two elements in the next test.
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
- **Wait for the view that reads before it appears** before typing into it. Until then the one it
  replaces may still be there, with fields of the same name, and takes the input. Assert a value
  only the new view has. Checked by: review-only; a run with each mocked read delayed shows it.
- **Change a mock's state only once the app's reads of it are done.** What the screen shows may
  come from an earlier read while another is on its way, so seeing it is not enough: that read
  then answers with the new state. Count the reads of the client the test built, with its
  request, response and error middleware, and wait for none pending. Counting at the mock also counts
  what the previous test's app, still mounted, sends late. Checked by: as above.
- A component that renders nothing distinguishable yet can be replaced with `vi.mock` and a
  stand-in that names it. A stand-in keeps the export's PascalCase name, which a camelCase naming
  rule on object keys refuses: allow it for the integration test files in the lint config. Test the real
  component once it renders something of its own. Review-only.
- **`toHaveTextContent` with a string matches the whole text,** unlike jest-dom's, which takes a
  part. For a part or a RegExp use `toMatchTextContent`. A `.not` with only a part
  passes while the part is on the page: review-only. Otherwise checked by: the suite, which times
  out with the expected part and the full text side by side.
- **A parametrised test that needs a fixture is `test.for`,** which passes the case, then the
  context: `test.for(cases)(name, ([first], { network }) => ...)`. `test.each` passes no
  context, and spreads array cases into the arguments. Checked by: the compiler, where the cases are typed.
- **A locator's text and name match whole by default in Vitest 5,** `exact: true`: a button with a
  second line is not found by its first. Pass a RegExp, or `exact: false`. Learned in practice.
  Checked by: the suite, which times out with `exact: true` in the locator it prints.
- **A hidden element still matches by text or label,** such as a view kept in `Activity`: only
  `getByRole` leaves it out. Symptom: "strict mode violation" on a text seen once on the page.
  `getByRole("option")` also finds the `<option>`s of every `select`: start from the list. Learned
  in practice. Review-only.
- **The test page is 414 × 896 px by default** (`browser.viewport`). A layout made for a larger window wraps or
  shrinks, and an element squeezed to no width is "not visible". Set the target window with
  `page.viewport(width, height)`. Review-only.
- **Two browser suites on one machine clash:** "Port 23315 is already in use", Vitest 5's fixed browser
  port. `--browser.api.port` does nothing: `browser.api` gave way to `test.api`. Set `api.port` in the
  browser project's own `test` config, or run one at a time. Learned in practice.
- **A style change that should change nothing** is checked with pictures: `toMatchScreenshot` in a
  project of its own, with references taken on the commit before. They hold for one machine, so keep
  them out of git. Load the fonts and finish the animations first.
- **`toMatchScreenshot` can pass with nothing to compare with:** outside CI a missing reference is
  written, and a retry then compares the page with itself. Compare with `--update=none`, and take
  new references with a command of its own. Checked by: a run with one reference removed, which fails.
- **Test files share one origin, so one `localStorage`.** Give each test a key of its own. The
  `storage` event never fires in the window that wrote: write from an `iframe` to stand for another
  window. Review-only.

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
  test needs: the network fixture and a render helper. The architecture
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
- Removing a test's handler fails it.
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
- The vitest-browser-react README: cleanup before each test, the `/pure` entry.
- vitest.dev/api/browser/assertions, vitest.dev/api/test and vitest.dev/config/browser/viewport:
  the text matchers, `test.for`, the default page size.
- developer.mozilla.org, "Window: storage event": not fired on the window that made the change.
- mswjs.io/docs/recipes/vitest-browser-mode and mswjs.io/docs/integrations/vitest: the fixture,
  `resetHandlers`, `worker.use`, no `stop()`.
- mswjs.io/docs/migrations/2.x-to-3.x: `msw/http`, `onUnhandledFrame`, `start()` throws when
  started.
- mswjs.io/docs/integrations/vite: the plugin and its `worker-only` mode.
- Read from the source of Vitest 5.1: the browser project's port from `test.api`, `browser.api`
  deprecated; a missing reference under each `update` setting.
- Learned in practice, Vitest 5.1 and MSW 3.0 in Edge, and read from their source: the recipe's
  per-test start failing on a file's second test; the `worker-only` plugin emitting the script in
  `generateBundle`; `vite build` ignoring project plugins; the `"error"` strategy erroring the
  frame whatever `quiet` says; the `locator('html')` failure; the two-elements symptom; a test passing
  only in file order.
