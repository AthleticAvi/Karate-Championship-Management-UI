# Screens

The inbound gateway: what each window shows and what its user does there.

## Index

- [purpose] Purpose
- [owns] Owns
- [contract] Contract
- [may-call] May call
- [facts] Facts

## [purpose] Purpose

Turns the user's actions into calls on business and data, and renders what data holds. One
folder per window: `control/` for the scorekeeper or admin, `display/` for the audience. A
screen decides nothing: a rule it needs lives in business (review-only).

## [owns] Owns

- `control/ControlWindow.tsx`: the control window, empty so far.
- `display/DisplayWindow.tsx`: the display window, empty so far.

## [contract] Contract

- Offers: one component per window, which `src/app/App.tsx` routes to.
- Requires: what reaches the backend comes in from `src/app/`, typed with business types. A
  screen never imports a gateway.
- Reads a store from `src/data/` with `useSyncExternalStore`, never by copying it into
  state in an Effect: see `[state]` in
  `context/workflow/web-frameworks/react/design/layers.md`.

## [may-call] May call

`business`, `data`, its own files, and the packages `react` and `react-router`. Checked by the
`allowed` rules in `.dependency-cruiser.js`, run by `npm run arch`. A UI library a later issue
approves gets its own row there and here.

## [facts] Facts

- No text, colors, typography or animation without the engineer's design: `CLAUDE.md` hard
  rule 14.
- The control window opens the display window and tells it which game to show: `[scope]` in
  `README.md`.
