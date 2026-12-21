import { expect, test } from "vitest";
import { packageImports, problems, type Sources } from "./themeCheck.ts";

const record = `# App

## [tokens] Tokens

**Color**

| Token          | Value     | Use     |
| -------------- | --------- | ------- |
| \`--color-one\`  | \`#AA0000\` | a side  |
| \`--font-text\`  | \`"Sans Variable", Tahoma, sans-serif\` | text |
| \`--step-1\` to \`--step-2\` | \`8px\`, \`16px\` | a grid |

**Settings: not CSS.**

| Setting | Default | Options |
| ------- | ------- | ------- |
| Sides   | left    | swap    |

## [next] Next

| \`--color-later\` | \`#000000\` | not in the section |
`;

const base = `@import "@fontsource-variable/sans/wght.css";
:root {
  --base-color-red: #aa0000;
  /* A comment; with a semicolon. */
  --base-font-family-sans: "Sans Variable", Tahoma, sans-serif;
  --base-space-1: 8px;
  --base-space-2: 16px;
  --base-size-text: 16px
}`;

const roles = `:root { --role-primary: var(--base-color-red); }`;

const theme = `:root {
  --color-one: var(--role-primary);
  --font-text: var(--base-font-family-sans);
  --step-1: var(--base-space-1);
  --step-2: var( --base-space-2 );
}`;

// The face the fixture's base imports, as its package registers it.
const faces = [
  "@font-face { font-family: 'Sans Variable'; src: url(./files/sans.woff2); }",
];

function check(
  changes: Partial<Sources>,
  registered: readonly string[] = faces,
): string[] {
  return problems({ record, base, roles, theme, ...changes }, registered);
}

test("problems_whenInStep_findsNothing", () => {
  expect(check({})).toEqual([]);
});

test("problems_whenNoTokensSection_reportsNoNameChecked", () => {
  expect(check({ record: "# App\n\n## [colors] Colors\n" })).toEqual([
    "README.md: no [tokens] section, so no name or value was checked",
  ]);
});

test("problems_whenSectionListsNoToken_reportsNoNameChecked", () => {
  expect(check({ record: "## [tokens] Tokens\n\nNone yet.\n" })).toEqual([
    "README.md: the [tokens] section lists no token, so no name or value was checked",
  ]);
});

test("problems_whenNoRecord_stillChecksTheTiers", () => {
  expect(
    check({ record: "# App\n", roles: ":root { --role-primary: #aa0000; }" }),
  ).toEqual([
    "README.md: no [tokens] section, so no name or value was checked",
    "src/design-system/roles.css: --role-primary holds '#aa0000', not var() of a base value",
  ]);
});

test("problems_whenSectionIsLast_readsItToTheEnd", () => {
  const last = "## [tokens] Tokens\n\n| `--color-one` | `#AA0000` | a side |";
  const one = ":root { --color-one: var(--role-primary); }";

  expect(check({ record: last, theme: one })).toEqual([]);
});

test.each([
  [
    "| `--a-1` to `--a-3` | `8px`, `16px` | x |",
    "'`--a-1` to `--a-3`' names 3 tokens and 2 values",
  ],
  ["| `--a` | `8px`, `16px` | x |", "'`--a`' names 1 tokens and 2 values"],
  [
    "| `--a-3` to `--a-1` | `8px` | x |",
    "'`--a-3` to `--a-1`' names 0 tokens and 1 values",
  ],
])("problems_whenRowCountsDiffer%#_reportsTheRow", (line, reason) => {
  const found = check({ record: `## [tokens] Tokens\n\n${line}\n` });

  expect(found).toContain(`README.md: the [tokens] row ${reason}`);
});

test("problems_whenThemeMissesAName_reportsIt", () => {
  const without = theme.replace(
    "  --font-text: var(--base-font-family-sans);\n",
    "",
  );

  expect(check({ theme: without })).toEqual([
    "src/app/theme.css: misses --font-text, which [tokens] in README.md lists",
  ]);
});

test("problems_whenThemeHoldsAnExtraName_reportsIt", () => {
  const extra = theme.replace("}", "  --color-two: var(--role-primary);\n}");

  expect(check({ theme: extra })).toEqual([
    "src/app/theme.css: declares --color-two, which [tokens] in README.md does not list",
  ]);
});

test.each([
  "#aa0000",
  "var(--role-primary, #aa0000)",
  "color-mix(in srgb, var(--role-primary), white)",
])("problems_whenThemeHoldsARawValue%#_reportsIt", (value) => {
  const raw = theme.replace("var(--role-primary)", value);

  expect(check({ theme: raw })).toContain(
    `src/app/theme.css: --color-one holds '${value}', not var() of a role or base value`,
  );
});

test("problems_whenRoleHoldsARawValue_reportsIt", () => {
  expect(check({ roles: ":root { --role-primary: #aa0000; }" })).toEqual([
    "src/design-system/roles.css: --role-primary holds '#aa0000', not var() of a base value",
  ]);
});

test("problems_whenRolePointsAtARole_reportsIt", () => {
  const chained =
    ":root { --role-primary: var(--base-color-red); --role-accent: var(--role-primary); }";

  expect(check({ roles: chained })).toEqual([
    "src/design-system/roles.css: --role-accent points at --role-primary, which is not a base value",
  ]);
});

test("problems_whenThemePointsAtAnUndeclaredName_reportsIt", () => {
  const typo = theme.replace("var(--role-primary)", "var(--role-primray)");

  expect(check({ theme: typo })).toEqual([
    "src/app/theme.css: --color-one points at --role-primray, which is not a role or base value",
  ]);
});

test("problems_whenThemePointsAtItsOwnName_reportsIt", () => {
  const own = theme.replace("var(--base-space-1)", "var(--step-2)");

  expect(check({ theme: own })).toEqual([
    "src/app/theme.css: --step-1 points at --step-2, which is not a role or base value",
    "src/app/theme.css: --step-1 comes to '16px', but [tokens] in README.md gives '8px'",
  ]);
});

test("problems_whenThemePointsAtItself_reportsItWithoutLooping", () => {
  const loop = theme.replace("var(--base-space-1)", "var(--step-1)");

  expect(check({ theme: loop })).toEqual([
    "src/app/theme.css: --step-1 points at --step-1, which is not a role or base value",
  ]);
});

test("problems_whenValueDiffersFromTheRecord_reportsIt", () => {
  const changed = base.replace("--base-space-1: 8px", "--base-space-1: 12px");

  expect(check({ base: changed })).toEqual([
    "src/app/theme.css: --step-1 comes to '12px', but [tokens] in README.md gives '8px'",
  ]);
});

test("problems_whenFontNamesAnotherFamily_reportsIt", () => {
  const other = base.replace('"Sans Variable"', '"Serif Variable"');
  const serif = ["@font-face { font-family: 'Serif Variable'; }"];

  expect(check({ base: other }, serif)).toEqual([
    `src/app/theme.css: --font-text comes to '"Serif Variable", Tahoma, sans-serif', but [tokens] in README.md gives '"Sans Variable", Tahoma, sans-serif'`,
  ]);
});

test("problems_whenFallbackDiffersFromTheRecord_reportsIt", () => {
  const changed = base.replace("Tahoma, ", "");

  expect(check({ base: changed })).toEqual([
    `src/app/theme.css: --font-text comes to '"Sans Variable", sans-serif', but [tokens] in README.md gives '"Sans Variable", Tahoma, sans-serif'`,
  ]);
});

test.each(['"Sans"', "Sans", 'Tahoma, "Sans Variable"'])(
  "problems_whenFirstFamilyHasNoFace%#_reportsIt",
  (families) => {
    const own = base.replace('"Sans Variable"', families);

    expect(check({ base: own })).toContain(
      `src/design-system/base.css: --base-font-family-sans names ${families}, Tahoma, sans-serif, which no imported font face registers`,
    );
  },
);

test("problems_whenFirstFamilyIsUnquoted_findsItsFace", () => {
  const unquoted = (text: string) => text.replace('"Sans Variable"', "Sans");
  const sans = ["@font-face { font-family: 'Sans'; }"];

  expect(
    check({ base: unquoted(base), record: unquoted(record) }, sans),
  ).toEqual([]);
});

test("problems_whenNoFaceImported_reportsTheFamily", () => {
  expect(check({}, [])).toEqual([
    'src/design-system/base.css: --base-font-family-sans names "Sans Variable", Tahoma, sans-serif, which no imported font face registers',
  ]);
});

test("problems_whenBaseNamedOutsideItsPrefix_reportsIt", () => {
  const unprefixed = base.replace("--base-size-text", "--size-text");

  expect(check({ base: unprefixed })).toEqual([
    "src/design-system/base.css: --size-text is not named --base-*",
  ]);
});

test("problems_whenRoleNamedOutsideItsPrefix_reportsIt", () => {
  expect(
    check({
      roles: ":root { --primary: var(--base-color-red); }",
      theme: theme.replace("--role-primary", "--primary"),
    }),
  ).toEqual(["src/design-system/roles.css: --primary is not named --role-*"]);
});

test.each(["var(--base-space-2)", "calc(VAR(--base-space-2) - 8px)"])(
  "problems_whenBaseHoldsAVar%#_reportsIt",
  (value) => {
    const pointing = base.replace(
      "--base-space-1: 8px",
      `--base-space-1: ${value}`,
    );

    expect(check({ base: pointing })).toContain(
      `src/design-system/base.css: --base-space-1 holds '${value}', but a base value is raw`,
    );
  },
);

test("problems_whenNameDeclaredTwice_reportsTheSecond", () => {
  const twice = theme.replace(
    "}",
    "  --role-primary: var(--base-color-red);\n}",
  );

  expect(check({ theme: twice })).toEqual([
    "src/app/theme.css: declares --role-primary again, first in src/design-system/roles.css",
    "src/app/theme.css: declares --role-primary, which [tokens] in README.md does not list",
  ]);
});

test("problems_whenPaletteHoldsAColorTwice_reportsIt", () => {
  const twice = base.replace("}", ";\n  --base-color-dark: #AA0000;\n}");

  expect(check({ base: twice })).toEqual([
    "src/design-system/base.css: --base-color-dark holds the color of --base-color-red",
  ]);
});

test("problems_whenSizesShareAValue_findsNothing", () => {
  // --base-space-2 and --base-size-text hold 16px in the base fixture.
  expect(base).toContain("--base-space-2: 16px");
  expect(base).toContain("--base-size-text: 16px");
  expect(check({})).toEqual([]);
});

test("problems_whenDeclaredOutsideRoot_reportsIt", () => {
  const media = `${theme}\n@media (prefers-reduced-motion: reduce) { :root { --step-1: 0px; } }`;

  expect(check({ theme: media })).toEqual([
    "src/app/theme.css: declares --step-1 outside :root, where tokens are not read",
  ]);
});

test("problems_whenStringHoldsBracesOrSemicolons_keepsItWhole", () => {
  const strings = `@font-face { font-family: "a}b"; }\n${base.replace(
    "}",
    ';\n  --base-color-mark: url("data:image/svg+xml;utf8,<svg>{}</svg>");\n}',
  )}`;

  expect(check({ base: strings })).toEqual([]);
});

test("packageImports_whenBaseImports_listsOnlyPackages", () => {
  const css = `@import "@fontsource-variable/a/wght.css";
@import './roles.css';
@import "/src/design-system/roles.css";
/* @import "commented/out.css"; */
@import 'b/index.css';`;

  expect(packageImports(css)).toEqual([
    "@fontsource-variable/a/wght.css",
    "b/index.css",
  ]);
});
