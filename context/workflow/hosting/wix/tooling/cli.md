# Wix Headless: CLI, link, preview and release

Applies when: Wix Headless, Wix-managed hosting, npm create @wix/new, headless link, wix.config.json, .wix folder, .env.local with WIX_CLIENT_ID, WIX_CLIENT_SECRET, wix env pull, wix dev, wix build, wix preview, wix release, preview shows old code, a change missing from the preview, stale upload, headers unchanged on the preview, preview does not build, release asks to confirm, --force, a preview link, a Wix deployment that shows ConnectYourDomain, CI build fails on WIX_CLIENT variables, local tests without Wix keys
Status: enforced
Builds on: `web-frameworks/astro/tooling/build.md`, `languages/typescript/tooling/npm.md`, `git/github/ci.md`

## Index

- [link] Linking creates a new Wix site and rewrites the project
- [files] What the link writes, and what is committed
- [ci] CI builds with placeholders, never the secret
- [local-testing] Local runs need real keys: test without Wix
- [preview] Preview uploads the last build as a fixed version
- [release] Release publishes; Wix never reads the repository
- [worktree-deploy] Deploy only from a checkout with its own install
- [verify] Verify
- [sources] Sources

## [link] Linking creates a new Wix site and rewrites the project

- `npm create @wix/new@latest -- headless link`, from the project root, logged in to Wix. Needs
  Node 24.22.1 or later and Astro 5 or 7 (Astro 6 is not supported), and no `wix.config.json`
  yet.
- It provisions a NEW Wix business and site in the logged-in account, named after the business
  name it asks for. Link from the account that should hold the site for now; moving it later is
  a transfer (`[handover]` in `hosting/wix/design/site.md`).
- It rewrites `astro.config`: the Wix hosting adapter, `output: 'server'`, the Wix integrations,
  and `static.wixstatic.com` in the image domains. It points `dev`, `build` and `preview` at the
  `wix` CLI and adds scripts such as `release` and `env`. The generic rules for that diff and for
  keeping the gate on the framework's own commands: `[adapter]` in
  `web-frameworks/astro/tooling/build.md`.
- CI and local Node must meet the CLI's minimum: the CLI package declares it in `engines`.

## [files] What the link writes, and what is committed

| Path | Holds | Git |
|---|---|---|
| `wix.config.json` | `appId`, `siteId`: public identifiers | Committed |
| `.env.local` | `WIX_CLIENT_ID` (equals `appId`), `WIX_CLIENT_INSTANCE_ID`, `WIX_CLIENT_PUBLIC_KEY`, `WIX_CLIENT_SECRET` | Ignored: holds a secret |
| `.wix/` | The CLI's local state | Ignored |

- `npx wix env pull` recreates `.env.local` on another computer or worktree, after `wix login`.
- Before pushing the link, and again before merging, search the diff for the values in `.env.local`: `[scope]` in
  `git/github/ci.md`.

## [ci] CI builds with placeholders, never the secret

- The Wix integration requires all four `WIX_CLIENT_*` variables when the config loads, so
  `astro check` and `astro build` fail without them: `[env-at-build]` in
  `web-frameworks/astro/tooling/build.md`.
- CI never deploys to Wix, so placeholder values in the workflow's `env` are enough. Never store
  the real secret as a CI secret for a build that does not need it.

## [local-testing] Local runs need real keys: test without Wix

- With the Wix adapter, `astro preview` finds no output to serve. With the Wix integrations,
  `astro dev` calls Wix on every page request and answers 500 without real keys in `.env.local`.
- Browser tests build a test config without the integrations whose names start with `@wix/`,
  static output, served by `astro preview`: `[test-build]` in
  `web-frameworks/astro/tooling/build.md`.
- Wix's middleware, hosting and injected scripts are then untested locally. Check them on a real
  `wix preview` before release.

## [preview] Preview uploads the last build as a fixed version

- `wix preview`, and `npm run preview` after the link, does NOT build. It uploads the existing build output as it is, so always run
  `npm run build` (the project's `wix build`) first. A stale upload makes every check on that
  preview meaningless: it looks like a change, a header or a fix that the host ignores.
- It prints a link to the fixed version and to the dashboard. Later changes do not alter it; each
  preview gets a new address.
- In practice the link opened with no Wix login (every page 200, an unknown path 404). How long it
  lasts and whether it can be revoked: undocumented.
- A healthy preview serves at once. A new address that answers with Wix's "ConnectYourDomain"
  page for minutes is a broken upload, not propagation: see `[worktree-deploy]`.

## [release] Release publishes; Wix never reads the repository

- `wix release` publishes the live site. Like preview, it uploads the existing build and does not
  build: run `npm run build` first, from the commit that was previewed.
- Wix never reads GitHub: the flow is pull request, merge, update the local main branch, then
  release from it. Never release from a feature branch.
- Release stops when the site's code was last changed outside the CLI and asks to confirm; a
  non-interactive run needs `--force`. Find out who changed it before forcing.
- Release saves a zipped copy of the source on Wix, leaving out hidden and ignored files. Keep
  secrets in ignored files only.
- `wix preview` and `wix release` both need `wix login` on that computer, as an owner or a
  collaborator.

## [worktree-deploy] Deploy only from a checkout with its own install

- A preview uploaded from a worktree whose `node_modules` was a junction to the main checkout's
  produced a deployment that never served (Wix's "ConnectYourDomain" error page). The same code
  from a worktree with its own `npm ci` served at once. The generic rule: `[worktrees]` in
  `languages/typescript/tooling/npm.md`.

## [verify] Verify

- `wix.config.json` is committed; `.env.local` and `.wix/` are ignored; no `WIX_CLIENT_SECRET`
  value appears in the repository or CI settings.
- A clean checkout with the placeholders set passes the gate; the browser suite runs with no env
  file.
- Each preview and release follows a fresh `npm run build`. Each release is from an up-to-date
  main branch, after a preview of the same commit served.

## [sources] Sources

- dev.wix.com/docs/go-headless/wix-managed-headless/full-integration-astro/get-started/connect-an-existing-astro-project:
  the link command, Node and Astro versions, a new business and site.
- dev.wix.com/docs/wix-cli/cli-for-headless/command-reference/project-commands/preview and
  .../release: both upload the existing build output and need `build` first, the fixed preview
  version, release's confirmation, `--force` and the source copy.
- Learned in practice, Astro 7: the rewritten config and scripts, the four variables at build,
  placeholders in CI, preview and dev blocked without keys, the preview link without login, the
  junction deployment that never served.
