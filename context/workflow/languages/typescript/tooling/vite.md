# Vite

Applies when: a Vite dev server or build, vite.config, a dev proxy to a backend, env variables or .env files, VITE_ prefix, loadEnv, import.meta.env untyped, a dev server on the wrong address or port, a backend unreachable at localhost, a static build served by another server, a client route that works in dev but not behind the real server, a second dev server refused, a mode named local, CSS Modules types, a class name typo that compiles, localsConvention, @import of a package stylesheet, font files in the build, Fontsource subsets, preloading a font, layout shift when a font swaps, size-adjust fallback
Status: enforced
Builds on: `tooling/static-analysis.md`

## Index

- [type-check] The build does not type-check
- [env] Env prefixes: what reaches the client
- [proxy] The dev proxy
- [host] The host trap: localhost is not one address
- [lock] A second dev server is refused
- [static-build] The static build
- [css] CSS: modules, imports and fonts
- [verify] Verify
- [sources] Sources

## [type-check] The build does not type-check

- Vite transpiles TypeScript and never type-checks it. A green `vite build` proves nothing about
  types.
- The build script runs the compiler first. With project references, as the official template
  sets up, that is `tsc -b && vite build`. Run `tsc -b` on its own as the type-check gate.
- Vite's client types, for `import.meta.env` and asset imports, come from `vite/client`. Where
  `types` defaults to `[]`, list it there: see `[defaults]` in
  `languages/typescript/standards/standards.md`.
- Vite ignores the tsconfig `target`. The browser floor is `build.target`.

## [env] Env prefixes: what reaches the client

- Only variables with the `envPrefix`, `VITE_` by default, are bundled into client code. Anything
  prefixed is public: never put a secret in one.
- A setting only the config needs, such as a proxy target, has no prefix and is read in the config
  with `loadEnv(mode, envDir, "")`. It never reaches the bundle.
- `.env` files are not in `process.env` while the config runs; only `loadEnv` reads them.
  Variables already in the environment win over every `.env` file.
- Load order, lowest to highest: `.env`, `.env.local`, `.env.[mode]`, `.env.[mode].local`. Ignore
  `*.local` in git, and commit a `.env.example` with names only.
- **`local` cannot be a mode name.** `loadEnv` throws "cannot be used as a mode name", because it
  clashes with the `.local` suffix. Pick another name, even where another tool calls its local
  profile `local`.
- In a TypeScript config checked without the runtime's types package, `process.cwd()` fails the
  type check. `loadEnv(mode, ".", "")` reads the same folder: `.` is the working directory. It
  differs from Vite's default `envDir`, the project root, when the config sets `root` or runs from
  another folder.

## [proxy] The dev proxy

- `server.proxy` forwards a path prefix from the dev server to a backend, so the client calls
  relative paths and the browser sees one origin.
- It exists only in the dev server. A static build has no proxy: same-origin relative paths are
  what make the built files work behind the real server unchanged.
- A proxy error in the terminal, such as `ECONNREFUSED`, with a 502 in the browser, means the
  backend is not listening at the target. Check the target's address, then the backend.

## [host] The host trap: localhost is not one address

- `server.host` defaults to `localhost`, and the operating system may resolve it to the IPv6
  address first. A server that listens on IPv4 only is then unreachable at `localhost`.
- Write the literal loopback address, for example `127.0.0.1`, in `server.host` and in every proxy
  target.
- Set `server.strictPort: true`. Without it, a taken port moves the server to the next free one
  with only an info line, and every bookmark and proxy pointing at the first port breaks.

## [lock] A second dev server is refused

- The CLI keeps one lock per command (`dev`, `preview`, `build`) for the same root, config file and
  mode. A second one is refused with "Found another Vite dev process", even on another port.
- The lock of a process that has exited is cleared on the next start. A refusal means the first
  is still running: stop it. `--bypass-lock` skips the check, and `strictPort` then refuses the
  taken port.
- The lock is not in the docs. Its source is the error text the CLI prints.

## [static-build] The static build

- `vite build` writes `dist/`, with hashed files under `dist/assets/`, and empties `dist/` first
  when it sits inside the project root. Keep both defaults unless the serving side needs others.
- `index.html` at the project root is the entry, and every file in `public/` is copied as is to
  the root of `dist/`. A server that allows only listed paths must allow `assets/` and refuses
  anything else: remove template files, such as a favicon, that it does not list, and keep
  `<link>` tags in `index.html` to allowed paths.
- `base` is `/` for an app served from the root of its address.
- **Client routes need the serving side.** The dev server and `vite preview` answer every unknown
  path with `index.html`. Another server does so only when told to: it must map each client route
  to `index.html`, or a reload on that route fails.
- `vite preview` serves the build for a local check only. It is not a production server and does
  not prove how the real server routes paths.

## [css] CSS: modules, imports and fonts

- **CSS Modules are built in.** A `.module.css` file is a module; `css.modules` configures it.
  `localsConvention: "camelCaseOnly"` exports a kebab-case class as a camelCase key only, so
  `.main-title` reads as `classes.mainTitle`.
- **The types are loose.** `vite/client` types a `.module.css` import as a default export,
  `{ readonly [key: string]: string }`. A misspelt class compiles, and with
  `noUncheckedIndexedAccess` each class is `string | undefined`. The named imports that
  `camelCaseOnly` allows at run time have no types at all: use the default import. `vite/client`
  has no types per class.
- `@import` is inlined, and every `url()` is rebased to the file that wrote it. A bare package
  path, such as `@import "<package>/file.css"`, resolves too.
- A file a `url()` names is emitted to `assetsDir` with a hash, or inlined below
  `build.assetsInlineLimit`. It is emitted whether the page uses it or not: every font subset
  file lands in the build.
- **Fontsource variable packages.** Import the axis file, such as `wght.css`, once. Each face
  covers one subset by `unicode-range`, so the browser fetches only the subsets the page uses,
  but the build emits every subset's file. The package docs: subset imports are "not available
  for variable fonts"; choosing subsets takes the Sass faces mixin, which needs Sass and a helper
  package.
- **A script's font may lack the digits.** A subset holds only its `unicode-range`: read the
  package's `unicode.json` to see which subset holds `0-9`, and prove in the browser which font
  drew a glyph, for example with the debugging protocol's `CSS.getPlatformFontsForNode`.
  It names each weight as its own family, such as `<Font> SemiBold`: match the name's start.
- **Fontsource static per-subset files carry no `unicode-range`.** The browser tries the last
  imported face first and fetches another only for the letters it lacks, so import the page's
  main script last. For two scripts on different pages, that breaks one of them: declare the
  `@font-face` rules yourself, with the ranges from the package's `unicode.json`. A bare
  `url('<package>/files/<file>.woff2')` resolves in Vite CSS as `@import` does. One style sheet
  then serves every language, and each page fetches only the files whose letters it shows.
  Declare Latin last, so it takes the punctuation the ranges share.
- **A web font's swap shifts the text.** A local fallback face with `size-adjust` and the ascent
  and descent overrides, measured against the web font's text, keeps the lines where they are:
  a shift of 0.004 went to 0 on a fast local server, with no preload. A preload, by importing the
  file with `?url` (the same hashed file the CSS emits), competes with the style sheet on a slow
  phone: measure first paint before keeping one.
- **One fallback face per weight.** A single regular face drawn bold by the browser is narrower
  than the real bold, so bold lines still move on the swap: size a bold local face for each bold
  weight.
- **One fallback family can hold several local fonts.** Faces of the fallback family can share a
  `unicode-range`, each sized to a different system's font (for example one for Windows and
  macOS, one for Linux). A face whose `local()` font is missing is skipped, so declare the most
  common system's last; check which face loaded through `document.fonts`.
- **Measure `size-adjust` in the DOM, not on a canvas.** Compare the total width of nowrap spans
  of the page's real text with the font files blocked and loaded. A canvas run leaves out spaces
  and Latin drawn from another face and was off by 1.5 to 2%. Chromium on Linux snaps font sizes
  to whole pixels, so there a small `size-adjust` change can jump the width by about 6%.
- **A new script's font widens the nav.** Re-check every header breakpoint when a language's
  font changes.

## [verify] Verify

- `tsc -b && vite build` passes, and `dist/` holds `index.html`, `assets/` and the files from
  `public/`, nothing else.
- The dev server prints the literal address and port, and a second start on a taken port fails.
- A proxied request reaches the target, or fails with the target's address in the error.
- Each client route loads by its full address from the real server, not only by navigation.
- No secret is in a `VITE_` variable, and `.env.local` is ignored by git.
- `dist/assets/` holds the font files, and the built page draws each sample text in the intended
  font.

## [sources] Sources

- vite.dev/guide/features, "TypeScript": transpile only, `isolatedModules`, `vite/client` types,
  `target` ignored.
- vite.dev/config, "Using Environment Variables in Config": `loadEnv` and the empty prefix.
- vite.dev/guide/env-and-mode: `VITE_`, load order, priority, `*.local`.
- vite.dev/config/server-options: `server.host`, `strictPort`, `proxy`.
- vite.dev/config/build-options: `outDir`, `assetsDir`, `emptyOutDir`, `build.target`.
- vite.dev/guide/static-deploy: `dist`, `base`, `vite preview`.
- vite.dev/guide/features, "CSS": `@import` inlining, `url()` rebasing, CSS Modules,
  `localsConvention`. The postcss-modules README: `camelCaseOnly`. vite.dev/guide/assets:
  hashed assets, `assetsInlineLimit`. The `vite/client` types, version 8: the `.module.css`
  declaration.
- fontsource.org/docs: "Install", "Variable Fonts", "Subsets" (not available for variable fonts),
  the Vite guide (hashed assets, no extra configuration), the Faces mixin.
- The CLI's own errors, version 8: the command lock and the `local` mode name.
- Learned in practice, version 8: a bare package path in a CSS `@import` resolved; every subset
  file emitted; a font's digits found by `CSS.getPlatformFontsForNode` in headless Edge.
