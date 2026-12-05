# Typed API client from an OpenAPI spec

Applies when: generating API types, openapi-typescript, openapi-fetch, a hand-written API type, Generated types are not up-to-date, generated types not type-checked, skipLibCheck, an API spec copied from another repo, a client test failing with Invalid URL, data undefined on a success, HTTP Basic, btoa InvalidCharacterError, non-ASCII credentials, a header name refused by a naming rule
Status: enforced
Builds on: `tooling/static-analysis.md`, `design/layers.md`

## Index

- [generate] Generate, commit, check
- [spec-copy] A spec owned by another repo
- [client] openapi-fetch
- [basic-auth] HTTP Basic with non-ASCII credentials
- [verify] Verify
- [sources] Sources

## [generate] Generate, commit, check

- Generate the types from the spec with openapi-typescript. Never hand-write a type the spec
  describes. Review-only.
- **Generate a `.ts` file, not a `.d.ts`.** The docs' examples write `.d.ts`, but with
  `skipLibCheck`, which skips every declaration file, a `.d.ts` is never type-checked.
- Commit the generated file, so a fresh clone type-checks and lints with no generate step. Run
  the generator with `--check` in the gate: it exits 1 when the file differs from what the spec
  generates now. The docs leave committing open; this is a house choice.
- `--check` compares the whole file exactly. Keep the formatter and the linter off it, and pin
  it to LF in `.gitattributes`: the generator writes LF, and a checkout with CRLF fails the
  check. A spec copied from another repo gets the same: LF pin, no formatter.
- One input per `--check` run. With several outputs in a Redocly config, the check exits on the
  first that is up to date, and the rest go unchecked.
- An upgrade of the generator or of the compiler package it prints with can change the output
  and fail `--check`: regenerate in the same change.
- The generator's peer range can lag the compiler. A peer outside it is handled as `[peers]` in
  `languages/typescript/tooling/npm.md` says.

## [spec-copy] A spec owned by another repo

- Keep a copy of the owner's spec in the repo, generated from, and refreshed by a script that
  copies it from the owner's checkout.
- A check compares the copy with the owner's file when the owner's checkout is configured, and
  says it skipped when not. CI, which has no such checkout, checks the generated types only.

## [client] openapi-fetch

- The outbound gateway provides a factory for the client, typed with the generated `paths`;
  the composition root calls it. Only the gateway imports the generated types or
  `openapi-fetch`: checked by the architecture test for the other layers, review-only for the
  composition root.
- A call resolves to `{ data, error, response }`. A 4xx or 5xx does not throw: `error` holds
  the parsed body, or its text when it is not JSON. A network failure rejects.
- `data` is also `undefined` on a success with no body, such as a 204. Where an empty success
  is valid, branch on `response.ok`, not on `data`.
- With no `baseUrl`, paths stay relative to the page, as same-origin serving wants. Outside a
  browser a relative URL has no base: `new Request` throws `Invalid URL`. A unit test passes an
  absolute `baseUrl` and its own `fetch` through the client options.
- A header every call sends, with a fixed value, goes in the client options' `headers`. One whose
  value changes per call goes in the call's `headers`, or in a middleware's `onRequest`.
- HTTP header names are case-insensitive. Where a lint naming rule refuses a key such as
  `Authorization`, write it in lower case.

## [basic-auth] HTTP Basic with non-ASCII credentials

- The value is `Basic ` and the base64 of `user-id:password`. A user-id with a colon is invalid.
- `btoa` throws `InvalidCharacterError` on a character above U+00FF. Encode to UTF-8 with
  `TextEncoder` first. Where every runtime that runs the code, the test runner included, has
  `Uint8Array.prototype.toBase64`, use it; otherwise turn each byte into a character and call
  `btoa`, as MDN shows. Use UTF-8 when the server decodes with it.
- A unit test with a non-ASCII password, against an expected value worked out outside the code,
  proves it.

## [verify] Verify

- The gate fails on a hand edit to the generated file, and on a changed spec copy when the
  owner's checkout is configured.
- The type check reports an error placed in the generated file.
- A unit test drives the client through its `fetch` option and checks the method, URL and
  headers sent.

## [sources] Sources

- openapi-ts.dev/introduction: generating from a local file, `paths` and `components`, the
  module settings.
- openapi-ts.dev/cli: `--output`, `--check`, the Redocly config.
- openapi-ts.dev/openapi-fetch and /openapi-fetch/api: `createClient`, `baseUrl`, `fetch`,
  fetch options such as `headers` on the client and per call, `{ data, error, response }`;
  /openapi-fetch/middleware-auth: `onRequest`.
- typescriptlang.org/tsconfig#skipLibCheck: skips type checking of declaration files.
- developer.mozilla.org/en-US/docs/Web/API/Window/btoa: `InvalidCharacterError`, the
  `TextEncoder` route, `toBase64`.
- RFC 7617 sections 2 and 2.1: user-pass, the colon, the UTF-8 charset.
- Learned in practice, openapi-typescript 7.13 and openapi-fetch 0.17, read in their source:
  `--check` compares the whole file and exits 1, on the first up-to-date output with several;
  the output is printed with LF; the client builds a `Request` before calling `fetch`; `data`
  and `error` on an empty or non-JSON body; the peer range `typescript@^5.x`.
