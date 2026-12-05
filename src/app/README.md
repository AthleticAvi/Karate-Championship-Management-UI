# App

The composition root: the entry point and the router.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts

## [purpose] Purpose

Starts the app and wires the layers together. It builds what a screen needs from the other
layers and hands it over, so no screen reaches for a gateway itself. It holds no rule and no
view of its own.

## [owns] Owns

- `main.tsx`: loads the stylesheets, then renders the app into `#root` of `index.html`, inside
  `StrictMode`, `LazyMotion` and `BrowserRouter`.
- `App.tsx`: the routes.
- `theme.css`: the app's theme, its own names mapped onto the design system's roles and base
  values. Empty until the design hand-off.
- `motionFeatures.ts`: the Motion features, `domAnimation`, which `LazyMotion` loads through a
  dynamic import, so the build puts them in a chunk of their own.

## [contract] Contract

- Offers: the control window at `/control` and the display window at `/display`; `/`
  redirects to `/control` in the client.
- Requires: an element with id `root` in `index.html`.
- Stylesheet order: `src/design-system/base.css`, `src/design-system/roles.css`, then
  `theme.css`, so each layer of tokens can point at the one before.

## [may-call] May call

Every layer (`screens`, `gateways`, `business`, `data`), the design system and any runtime
dependency in `package.json`, not a dev dependency. Nothing
outside the layers: a file in `src/` that sits in no layer folder fails. Checked by the
`allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

## [facts] Facts

- **A new client route needs a backend security row.** The backend forwards `/control` and
  `/display` to `index.html` and serves `/`, `/index.html`, `/assets/**`, `/favicon.ico`,
  `/favicon.svg` and `/fonts/**`. It denies any other path.
- React Router in declarative mode: `<Routes>` and `<Route>` elements, not a route object.
- **`LazyMotion` is `strict`, but that guards nothing in the page:** Motion's check runs only
  where a `process` global exists, which a browser page lacks. The lint rule
  `no-restricted-imports` in `eslint.config.js` is the check: it refuses the eager `motion`
  component.
