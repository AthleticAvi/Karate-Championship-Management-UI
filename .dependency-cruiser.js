// The architecture test: what each layer may depend on. `npm run arch` runs it.
// https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md
//
// `allowed` is the `[may-call]` matrix of the layer READMEs under src/, and nothing else: a
// dependency no row names fails. A file in no row fails when it depends on anything or anything
// depends on it, and `no-orphans` catches the one that does neither. Keep this file and the
// READMEs in step.

/** @type {import("dependency-cruiser").IConfiguration} */
export default {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "No cycles, between layers or inside one: context/workflow/design/layers.md [dependencies].",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
      severity: "error",
      comment:
        "A module nothing uses and that uses nothing is dead code, or a file in no layer. A dot file at the root, such as this config, is loaded by its tool.",
      from: { orphan: true, pathNot: ["^[.][^/]+[.]js$"] },
      to: {},
    },
    {
      name: "no-jsx-outside-ui",
      severity: "error",
      comment:
        "JSX compiles to an import of react/jsx-runtime that no rule sees, so a .tsx file outside the composition root and screens would use React unseen. Only those two layers hold .tsx files.",
      from: { path: "^src/(gateways|business|data)/.+[.]tsx$" },
      to: {},
    },
    {
      name: "no-jsx-outside-ui-imported",
      severity: "error",
      comment:
        "The same, for a .tsx file that imports nothing but is imported.",
      from: {},
      to: { path: "^src/(gateways|business|data)/.+[.]tsx$" },
    },
    {
      name: "no-test-support-outside-tests",
      severity: "error",
      comment:
        "src/app/testing/ is for integration tests only. Imported by app code, it would ship the test packages in the build; a unit test runs in Node, without the browser it needs.",
      from: { pathNot: ["[.]int[.]test[.]tsx?$", "^src/app/testing/"] },
      to: { path: "^src/app/testing/" },
    },
    {
      name: "no-fixtures-outside-tests",
      severity: "error",
      comment:
        "A *Fixture.ts file holds made-up data and stand-ins for tests, in the layer whose types it builds. Imported by app code, it would ship them in the build.",
      from: { pathNot: ["[.]test[.]tsx?$", "Fixture[.]ts$"] },
      to: { path: "^src/.+Fixture[.]ts$" },
    },
    {
      name: "not-to-unresolvable",
      severity: "error",
      comment:
        "An import that resolves to no file. Without this rule it fails as not-in-allowed, which points at the matrix instead of the import.",
      from: {},
      to: { couldNotResolve: true },
    },
  ],

  allowedSeverity: "error",
  allowed: [
    // src/app/README.md: the composition root wires every layer, and may use any runtime
    // dependency in package.json.
    {
      from: { path: "^src/app/" },
      to: { path: "^src/(app|screens|gateways|business|data|design-system)/" },
    },
    { from: { path: "^src/app/" }, to: { dependencyTypes: ["npm"] } },

    // A layer uses its own files. src/design-system/README.md: nothing else, so it stays generic
    // and can move out of the app. dependency-cruiser does not read CSS: npm run check:generic
    // checks the CSS paths.
    {
      from: { path: "^src/(gateways|business|data|design-system)/" },
      to: { path: "^src/$1/" },
    },

    // src/screens/README.md. Each window uses its own files and what both share, never the
    // other window; screens/shared/ imports neither window.
    {
      from: { path: "^src/screens/(control|display)/" },
      to: { path: "^src/screens/($1|shared)/" },
    },
    {
      from: { path: "^src/screens/shared/" },
      to: { path: "^src/screens/shared/" },
    },
    { from: { path: "^src/screens/" }, to: { path: "^src/(business|data)/" } },
    {
      from: { path: "^src/screens/" },
      to: { path: "^node_modules/(react|react-router|motion|react-i18next)/" },
    },

    // src/gateways/README.md: business types only, and the HTTP client.
    {
      from: { path: "^src/gateways/" },
      // "type-import" is a type written as import("..").T. dependency-cruiser also reads
      // `import f, { type T }` as type-only; business has no default export to import that way,
      // because the lint rule no-restricted-exports refuses one.
      to: {
        path: "^src/business/",
        dependencyTypes: ["type-only", "type-import"],
      },
    },
    {
      from: { path: "^src/gateways/" },
      to: { path: "^node_modules/openapi-fetch/" },
    },

    // src/data/README.md
    { from: { path: "^src/data/" }, to: { path: "^src/business/" } },

    // A unit test in any layer uses the test runner.
    {
      from: { path: "^src/.+[.]test[.]tsx?$" },
      to: { path: "^node_modules/vitest/" },
    },

    // An integration test in any layer, and the shared support in src/app/testing/: the browser
    // test packages, and that support, the one way such a test reaches the app's translations
    // and the mocked network. src/app/README.md.
    {
      from: { path: ["^src/.+[.]int[.]test[.]tsx?$", "^src/app/testing/"] },
      to: { path: "^node_modules/(vitest|vitest-browser-react|msw)/" },
    },
    {
      from: { path: "^src/.+[.]int[.]test[.]tsx?$" },
      to: { path: "^src/app/testing/" },
    },

    // Tooling outside the layers: config files and repo scripts use packages, the runtime and
    // each other's scripts, never src/.
    {
      from: { path: ["^scripts/", "^[^/]+[.]config[.](js|ts)$"] },
      to: { dependencyTypes: ["npm-dev", "core"] },
    },
    { from: { path: "^scripts/" }, to: { path: "^scripts/" } },
    // The end-to-end config types the option its fixtures declare.
    {
      from: { path: "^playwright[.]config[.]ts$" },
      to: { path: "^e2e/fixtures[.]ts$", dependencyTypes: ["type-only"] },
    },

    // The end-to-end suite drives the built UI from outside: the test runner and its own files,
    // never src/.
    { from: { path: "^e2e/" }, to: { dependencyTypes: ["npm-dev"] } },
    { from: { path: "^e2e/" }, to: { path: "^e2e/" } },
  ],

  options: {
    // Build output and the library-owned context/ stay out. Packages stay in, unfollowed, so a
    // rule can name them: excluding them would drop every dependency on them unseen.
    exclude: { path: "^(dist|coverage|context)/" },
    doNotFollow: { path: "^node_modules/" },
    // Resolve packages through their "exports", as the bundler and Node do. Without it a
    // package with only "exports" stays unresolved, and its path names no package.
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
    },
    // Type-only imports count: a layer that imports a type from another depends on it.
    tsPreCompilationDeps: true,
    skipAnalysisNotInRules: true,
  },
};
