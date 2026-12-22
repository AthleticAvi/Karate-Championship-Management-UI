# Wix edge: response headers and injected scripts

Applies when: security headers on Wix, Content-Security-Policy on a Wix site, X-Frame-Options missing, middleware headers seem dropped, headers identical with and without middleware, _headers on Wix, Strict-Transport-Security from Wix, static.parastorage.com scripts, CSP violations on the preview, Content-Security-Policy-Report-Only, cookie consent on Wix, consentPolicyManager, analytics before consent, a tag or pixel added in the Wix dashboard, image/undefined, a logo or favicon missing on Wix, /_image on Wix
Status: enforced
Builds on: `design/web-ui.md`, `web-frameworks/astro/tooling/build.md`

## Index

- [headers] A Wix Headless site sets its own headers from middleware
- [policy] Prefer a CSP without a script allowlist
- [injected] Wix injects scripts after the page renders
- [consent] The default consent policy runs analytics before a choice
- [images] Wix answers `/_image` as `image/undefined`
- [verify] Verify
- [sources] Sources

## [headers] A Wix Headless site sets its own headers from middleware

- Middleware headers (Content-Security-Policy, X-Frame-Options, Referrer-Policy) reach visitors
  on a Wix Headless preview of a fresh build. The adapter's `_headers` reaches static files only.
- Trap: headers identical with and without the middleware mean a stale upload, not a host that
  drops them. `wix preview` uploads the existing build: `[preview]` in
  `hosting/wix/tooling/cli.md`.
- Wix's support article says security headers cannot be set except on enterprise. Read as
  covering editor sites, not headless: that reading is an interpretation, unverified.
- Wix itself sends `Strict-Transport-Security: max-age=31556952` (no `includeSubDomains`, no
  `preload`) and `X-Content-Type-Options: nosniff`. HSTS on a connected custom domain:
  unverified.

## [policy] Prefer a CSP without a script allowlist

- A strict policy blocks Wix's injected scripts (`[injected]`): `script-src 'self'` plus hashes
  gave 6 blocked scripts, a `'self'`-only report-only policy 240 violations over 10 pages.
- A policy that lets them run needs `'unsafe-inline' 'unsafe-eval' blob:`,
  `https://static.parastorage.com`, a per-deployment `*.wix-host.com` embedded-scripts host, and
  connects to `frog.wix.com` and `www.wixapis.com`. That leaves little XSS protection, a preview
  cannot prove the host list for the live domain, and it silently blocks a tag added later in the
  dashboard.
- Default for a site that renders no visitor input: a CSP of only
  `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`, plus
  `X-Frame-Options: DENY`, `Referrer-Policy` and a `Permissions-Policy` denying unused features.
  Leave HSTS and `nosniff` to Wix. Gave zero violations with Wix's scripts all loading.
- Leave `browsing-topics` out of `Permissions-Policy`: Edge logs it as unrecognized.
- If a Wix dashboard panel shows the site in a frame and breaks, allow that origin in
  `frame-ancestors` and drop `X-Frame-Options`. Not tested.
- Ship `Content-Security-Policy-Report-Only` first when a change could block something. Enforce
  only after a fresh-build preview shows zero violations across pages, the consent banner and the
  forms.

## [injected] Wix injects scripts after the page renders

- Scripts from `static.parastorage.com`: cookie-consent client, site consent policy, BI, web
  vitals, site analytics, tag manager. Also inline scripts and a JSON-LD block with the
  dashboard's SEO data. The local build and the browser suite never see them.
- Wix's edge adds them after the site's middleware runs: they are not in `dist/` or the server
  bundle, and middleware cannot hash them. The tag manager also creates `blob:` scripts and one
  script uses `eval`.
- Probe that worked: one fresh browser context per page, `securitypolicyviolation` events
  collected by an init script, request hosts logged, an invalid body posted to the form endpoint.
- The list changes with Wix's releases. A wrong policy breaks the consent banner or the forms on
  the live site only.
- Before writing SEO structured data, check what Wix's JSON-LD already says, so the page does not
  carry two conflicting blocks.

## [consent] The default consent policy runs analytics before a choice

- The default policy grants every category, so analytics runs and sets a cookie before the visitor
  chooses. `window.consentPolicyManager` changes it; use one consent solution only, an app or
  code.
- Anything added in the dashboard (a tag, a pixel, Google Analytics, a social pixel) loads through
  Wix's tag manager and runs inside Wix's consent setup; the site's code does not block it. Wix
  forwards page views only when `analytics` or `advertising` is granted.

## [images] Wix answers `/_image` as `image/undefined`

- The Wix adapter's image service does not resize. Wix answers the `/_image` endpoint with
  `Content-Type: image/undefined`; with Wix's `nosniff` the browser refuses it, so a logo and a
  favicon from `<Image>` or `getImage` silently failed. The endpoint stays reachable, so a
  status check passes.
- Wix serves the `/_astro/` files with the right type: use them, `[images]` in
  `web-frameworks/astro/tooling/build.md`. Learned in practice.

## [verify] Verify

- On a fresh-build preview, every image and the favicon loads (natural width above 0).
- Build first, then `wix preview`. On that preview: the response headers of a static and a
  rendered page are the intended ones.
- The console shows zero CSP violations, report-only or enforced, after any change to the policy,
  consent, tags or the Wix packages.

## [sources] Sources

- support.wix.com/en/article/request-adding-and-customizing-security-headers and
  support.wix.com/en/article/wix-enterprise-adding-and-setting-up-security-headers: no custom
  headers, enterprise only, nosniff.
- dev.wix.com/docs/go-headless/wix-managed-headless/full-integration-astro/feature-guides/manage-cookie-consent:
  the injected runtime scripts and the consent policy.
- Learned in practice on a preview of a fresh build: middleware headers reaching visitors, the
  headers Wix sends, the injected scripts and the 6 violations under a strict policy, the hosts
  and inline code a permissive policy would need, the minimal policy at zero violations. An earlier
  test of a stale upload had wrongly shown the headers dropped.
- Learned in practice, Astro 7: `/_image` answered as `image/undefined` and refused under
  `nosniff`, the `/_astro/` file served with the right type.
