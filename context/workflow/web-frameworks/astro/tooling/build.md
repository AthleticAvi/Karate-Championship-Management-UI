# Astro build and checks

Applies when: an Astro project's gate, astro check, astro build, @astrojs/check, a type error in an .astro file the build did not catch, adding a hosting adapter, output server, a host's link tool rewrote astro.config, npm scripts replaced by a host's CLI, Missing environment variable, EnvInvalidVariables, env.schema, astro:config:setup, a build that passes locally and fails in CI, astro preview finds no output, the dev server answers 500 without keys, a test config without the host integrations, static output for tests, a POST-only API route, prerender = false breaks the static build, _headers not applied, a CSP header missing on server-rendered pages, middleware headers missing on the host, a CSP hash that does not match, an image or favicon missing on the host, naturalWidth 0, the /_image endpoint, Image or getImage with a local image, a pass-through image service, an image with the wrong Content-Type, a palette PNG grows when saved
Status: enforced
Builds on: `tooling/static-analysis.md`, `languages/typescript/tooling/npm.md`, `design/web-ui.md`

## Index

- [gate] The gate runs check, then build
- [adapter] A hosting adapter changes the output and the scripts
- [env-at-build] Settings an integration requires fail the build
- [test-build] Host integrations block preview: test on a separate config
- [headers] Response headers and CSP hashes
- [images] Local images through the image endpoint can break on the host
- [verify] Verify
- [sources] Sources

## [gate] The gate runs check, then build

- `astro build` does not type-check. `astro check` does, `.astro` files included. It needs
  `@astrojs/check` and `typescript` as dev dependencies.
- The `verify` script runs `astro check && astro build`, then the repo's other checks.
- `astro check` loads the config and its integrations, so an integration that fails while the
  config loads fails the check before the build runs.

## [adapter] A hosting adapter changes the output and the scripts

- Adding a host's adapter, by hand or through the host's own link tool, sets `output: 'server'`
  and adds the adapter and its integrations to `astro.config`. A link tool rewrites the whole
  file: review that diff like code.
- A link tool may also point the `build`, `dev` and `preview` scripts at the host's CLI. Keep the
  gate on `astro check` and `astro build` directly, so it runs without the host's login.

## [env-at-build] Settings an integration requires fail the build

- An integration can require environment variables when the config loads
  (`astro:config:setup`), or declare them in `env.schema`, which is validated while
  prerendering. A missing one fails `astro check` and `astro build`, not only the running site.
- Symptoms: `Missing environment variable <NAME>`; `EnvInvalidVariables: The following
  environment variables defined in env.schema are invalid`.
- Locally the values sit in an ignored env file the host's tool writes. CI gets placeholders: see
  `[scope]` in `git/github/ci.md`.
- To find the full list, build a clean checkout with no env file: each run names the next
  missing variable.

## [test-build] Host integrations block preview: test on a separate config

- A host integration that cannot run without real keys blocks local runs: `astro preview` with the
  host's adapter finds no output to serve, and `astro dev` answers 500 without the keys.
- The browser suite builds with a separate test config: the real config minus the host's adapter
  and integrations, `output: 'static'`, served by `astro preview`. Import the real config and
  remove from it, so the two cannot drift.
- The host layer is then untested. Before release, check it once on the host's own preview: see
  `[host-edge]` in `design/web-ui.md`.
- A POST-only API route still builds under static output: it prerenders to an empty file.
  Exporting `prerender = false` from it breaks the static test build; leave it out.

## [headers] Response headers and CSP hashes

- On an adapter that builds a Cloudflare-style worker, a `_headers` file reaches static files
  only. Server-rendered responses get their headers from middleware, which can return a new
  `Response` with the headers set. These reach visitors on the host when the uploaded build is
  fresh.
- Headers identical with and without the middleware on a host's preview point to a stale build,
  not a host that drops them. Build before every preview.
- A CSP hash is over the element's text as UTF-8, with line breaks normalised to LF. A hash taken
  over a file checked out with CRLF does not match.

## [images] Local images through the image endpoint can break on the host

- A host adapter can swap the image service for a pass-through one that does not resize. `<Image>`
  and `getImage` for a local image still point to the `/_image` endpoint, and the host decides
  how that answers.
- Symptom: the logo or the favicon is missing with no error, the image's natural width is 0. A
  wrong `Content-Type` on `/_image` with `nosniff` makes the browser refuse it.
- Fix: use the imported image's own URL (`logo.src`), the hashed file under `/_astro/`. The
  pass-through does not resize: pre-size copies of a large file.
- Pre-size them once with the `sharp` already installed. A 256-colour PNG saved plainly grows
  (49 KB became 131 KB): keep it a lossless palette with
  `png({ palette: true, colours: 256, quality: 100, dither: 0 })`. Learned in practice.
- The test build without the host integrations keeps the default service, so it cannot see this.
  Check every image loads on the host's preview of a fresh build. Learned in practice.

## [verify] Verify

- On the host's preview of a fresh build, every image and the favicon has a natural width above 0.
- A deliberate type error in a `.astro` file fails `npm run verify`.
- A clean checkout with no env file and the placeholders set passes `npm run verify`.
- The test config builds and serves with no env file and no host login.
- On the host's preview of a fresh build, a static page and a server-rendered page each carry the
  expected headers.

## [sources] Sources

- docs.astro.build/en/reference/cli-reference: `astro check` and `@astrojs/check`.
- docs.astro.build/en/guides/environment-variables: `astro:env` and its schema.
- Learned in practice, Astro 7 with a host's link tool: the rewritten config and scripts, the
  build failing on the integration's variables, and the two error texts above.
- Learned in practice: preview and dev blocked by a host integration without keys, the static test
  config, the POST-only route prerendering to an empty file, `_headers` reaching static files
  only, the CSP hash input.
- Learned in practice: a host adapter's pass-through image service, and local images through
  `/_image` refused by the browser on the host while the test build showed them.
