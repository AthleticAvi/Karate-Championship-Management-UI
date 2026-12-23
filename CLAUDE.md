# Karate Championship Management UI

The web UI for a WKF Kumite bout system: a control window for the scorekeeper or admin, and a
display window, the audience scoreboard. Built into static files and served by the Spring Boot
backend from the same address as its API.

This file is a router. Pick up context before anything else, and make no assumptions.

**Start with `context/workflow/README.md`.** It covers how to classify work, modes, how to look
things up, and where knowledge belongs. Generic how-to lives there. Project facts live in the
layer READMEs under `src/`, and in the root `README.md` where no layer owns them.

**Told to work a milestone or a parent issue autonomously?** You are the orchestrator: read
`context/workflow/delivery/agent-runs/orchestrated.md` and follow it.

## Technologies

These apply, and are listed in `context/workflow.json`:

- `languages/typescript`: standards; Vite, npm, static analysis, the architecture test and the
  typed API client under `tooling/`; unit tests under `testing/`.
- `web-frameworks/react`: standards for components, Hooks and StrictMode; how the layers and
  state map onto React under `design/`.

Technology folders not named here do not apply. The workflow copy also holds `languages/java`,
`web-frameworks/spring-boot` and `databases/mongodb`: they belong to the backend and do not
apply to this repo.

## Route by domain

`src/` is split into layers, each with a README: `[purpose]`, `[owns]`, `[contract]`,
`[may-call]` and `[facts]`. What a layer may call is enforced by `.dependency-cruiser.js`. Facts
no layer owns stay in the root `README.md`.

| Need                                                                 | Read                                             |
| -------------------------------------------------------------------- | ------------------------------------------------ |
| Entry point, router, client routes, wiring the layers                | `src/app/README.md`                              |
| The control and display windows                                      | `src/screens/README.md`                          |
| Calls to the backend, the API spec copy and generated types          | `src/gateways/README.md`                         |
| Addresses, endpoints, auth, live updates, ending, versions, warnings | `[backend-contract]` in `src/gateways/README.md` |
| Rules and domain types                                               | `src/business/README.md`                         |
| The store a screen reads                                             | `src/data/README.md`                             |
| Design tokens, fonts, the generic check, what the theme maps         | `src/design-system/README.md`                    |
| Making a theme, pictures of every theme                              | `[theme]` in `src/app/README.md`                 |
| Why the app exists, who uses it, the first real date                 | `[mission]` in `README.md`                       |
| Requirements, packaging, UI approach, data flow, ruled-out options   | `[stack]` in `README.md`                         |
| Roles, windows, the target machine, what the display shows           | `[scope]` in `README.md`                         |
| Design system placement, font choice, screens, style, layouts, keys  | `[design]` in `README.md`                        |
| The palette, never color alone, marker shapes, the clock's colors    | `[colors]` in `README.md`                        |
| Token values and uses, generic and app names, the app settings       | `[tokens]` in `README.md`                        |
| Languages, the translation library, wording rules, digits, terms     | `[texts]` in `README.md`                         |
| Keyframes, Motion overlays, timing, sound, the banner, easing, RTL   | `[animations]` in `README.md`                    |
| What is still undecided                                              | `[open]` in `README.md`                          |

Files use `## [tag] Title` sections and an `## Index`. Grep the tag and read that section:
`grep -n "^## \[" <file>`.

## Stack

Vite, React and TypeScript, with React Router in declarative mode. `npm run build` writes the
static files to `dist/`, which the backend serves. Only the dependencies an issue approves are
installed, at exact versions. UI libraries, decided 2026-12-05: CSS Modules and CSS custom
properties for styling and tokens, CSS keyframes and Motion for animation, the Web Audio API for
sound, i18next with react-i18next for English and Arabic, Noto Sans Arabic, Noto Sans and,
since 2026-12-23, Alexandria, Noto Naskh Arabic, Rubik and Cairo, self-hosted via Fontsource. See `[stack]` in
`README.md`.

## Commands

Run them from the repo root with Node 24.2 or later; `npm install` refuses an older one.

```
npm install                           install the locked dependencies, and point git at hooks/
npm run verify                        the gate, as CI runs it: API types check, type check,
                                      format check, lint, architecture test, generic check, unit
                                      tests with the
                                      coverage floor, build, context checks
npm run dev                           dev server on 127.0.0.1:5173, /api proxied to the backend
npm run typecheck                     tsc -b: type-check the app, the configs and scripts/
npm run format                        format every file; format:check only reports
npm run lint                          ESLint, failing on any warning
npm run arch                          the architecture test: what each layer may depend on
npm run check:generic                 fail on a project term, or a CSS path into the app, in
                                      src/design-system/
npm run api:check                     fail when the generated API types or, with BACKEND_DIR
                                      set, the spec copy are stale
npm run api:refresh                   copy the backend's spec from BACKEND_DIR, regenerate types
npm run api:generate                  regenerate src/gateways/apiSchema.ts from api/openapi.yaml
npm test                              the unit suite; test:coverage adds the coverage floor
npm run test:int                      the integration suite, Vitest browser mode in Edge; CI
                                      runs it too
npm run looks                         pictures of both windows in every theme, compared with
                                      those of an earlier commit; see [theme] in src/app/README.md
npm run test:e2e                      the end-to-end suite, Playwright Test in Edge against the
                                      real backend; local only, see below
npm run verify:all                    every suite: verify, then test:int and test:e2e
npm run build                         type-check, then build into dist/
npm run preview                       serve dist/ locally; not how the backend serves it
npm run audit                         fail on a high or critical advisory; not part of verify
node context/tools/index.ts           regenerate indexes, then report structure problems
node context/tools/index.ts --check   change nothing; fail on a stale index or a problem
node context/tools/terms.ts           fail on a project term in the workflow, or a stack
                                      term outside a technology folder
```

Hooks: `commit-msg` checks the message, `pre-push` checks formatting. CI runs both checks too.

**The end-to-end suite is local only** (CI cannot reach the backend). It needs `BACKEND_DIR` set
to the backend repo, Maven and a JDK, and MongoDB as replica set `rs0` on `127.0.0.1:27027`. It
builds the UI, starts the backend with the `local` profile on a fresh database with a generated
Admin, and stops it afterwards. To reuse a backend already running, start it with the suite's
settings and export the same `E2E_DATABASE`, `E2E_ADMIN_USERNAME` and `E2E_ADMIN_PASSWORD`; with
any of them unset, a backend already on `127.0.0.1:8787` fails the run instead.

## Hard rules

1. **Reuse first, framework first.** If the framework or the platform already does it, use it.
   A hand-rolled equivalent is rejected regardless of quality. See `[reuse]` in
   `context/workflow/design/principles.md`.
2. **Every finding goes to the engineer**, not to a file and not to the tracker. Bugs, missing
   features, refactors, enhancements: surface them and stop. The engineer decides on an issue.
3. **No session artefacts.** No plan, handoff, next-session prompt or notes files. Markdown is
   for domain READMEs, `context/workflow/` and root docs only.
4. **Architecture and scope decisions are made by the engineer**, outside Claude Code. Implement
   the decision; do not make it.
5. **One thing at a time**, confirmed working and signed off before the next starts.
6. **Design deliberately.** Answer the design check in `context/workflow/delivery/planning.md`.
   SOLID, KISS, reuse and patterns are in `context/workflow/design/`.
7. **Gateways, business and data never mix.** See `context/workflow/design/layers.md`.
8. **`context/workflow/` stays generic:** project agnostic everywhere, and stack agnostic outside
   its technology folders. `node context/tools/terms.ts` checks for known terms.
9. **Record knowledge last.** Before every PR, ask what a future agent would not know.
10. **The backend contract is fixed.** Build on `[backend-contract]` in `src/gateways/README.md`
    as it is. A change the UI needs goes to the engineer for the backend repo; never work around
    it here.
11. **Always `127.0.0.1`, never `localhost`.** The backend listens on IPv4 only.
12. **A new client route needs a backend security row.** Anything outside the listed routes is
    denied by the backend.
13. **No SSR.** The UI is a static build served by Spring Boot; no server of its own.
14. **Design comes from the engineer.** Colors, typography, texts and animations are decided
    outside the repo. A decided value never changes without the engineer. Never invent a missing
    one; ask. **Exception, for the milestone "First screens: the Kumite bout" only**
    (2026-12-21): the engineer delegated the wording and the looks still missing. Draft a text by
    `[texts]` and a look by `[design]` in `README.md`, use it, record it there, and list it in the
    PR so the engineer can correct it.

**Exception for orchestrated runs** (`context/workflow/delivery/agent-runs/orchestrated.md`),
granted by the engineer, for that run only:

- Rule 2: findings go to the run issue, the engineer's review point for the run.
- Rule 5: the engineer's instruction to run is the sign-off to merge each PR that passes the
  merge gate, and to start the next issue.
- Rule 4 still holds. An agent never makes an architecture or scope decision. When the work
  needs one, it opens a draft PR with the options and its recommendation, and records it in the
  run issue. The orchestrator leaves that PR unmerged and carries on with issues that do not
  depend on it.
