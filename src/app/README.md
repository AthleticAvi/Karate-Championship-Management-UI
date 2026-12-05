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

- `main.tsx`: renders the app into `#root` of `index.html`, inside `StrictMode` and
  `BrowserRouter`.
- `App.tsx`: the routes.

## [contract] Contract

- Offers: the control window at `/control` and the display window at `/display`; `/`
  redirects to `/control` in the client.
- Requires: an element with id `root` in `index.html`.

## [may-call] May call

Every layer (`screens`, `gateways`, `business`, `data`) and any runtime dependency in
`package.json`, not a dev dependency. Nothing
outside the layers: a file in `src/` that sits in no layer folder fails. Checked by the
`allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`.

## [facts] Facts

- **A new client route needs a backend security row.** The backend forwards `/control` and
  `/display` to `index.html` and serves `/`, `/index.html`, `/assets/**`, `/favicon.ico`,
  `/favicon.svg` and `/fonts/**`. It denies any other path.
- React Router in declarative mode: `<Routes>` and `<Route>` elements, not a route object.
