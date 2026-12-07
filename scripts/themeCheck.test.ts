import { expect, test } from "vitest";
import { problems, type Sources } from "./themeCheck.ts";

const record = `# App

## [tokens] Tokens

**Color**

| Token          | Value     | Use     |
| -------------- | --------- | ------- |
| \`--color-one\`  | \`#AA0000\` | a side  |
| \`--font-text\`  | \`"Sans"\`  | text    |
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
  --base-font-family-sans: "Sans Variable";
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

function check(changes: Partial<Sources>): string[] {
  return problems({ record, base, roles, theme, ...changes });
}

test("problems_whenInStep_findsNothing", () => {
  expect(check({})).toEqual([]);
});

test("problems_whenNoTokensSection_reportsNothingChecked", () => {
  expect(check({ record: "# App\n\n## [colors] Colors\n" })).toEqual([
    "README.md: no [tokens] section, so nothing was checked",
  ]);
});

test("problems_whenSectionListsNoToken_reportsNothingChecked", () => {
  expect(check({ record: "## [tokens] Tokens\n\nNone yet.\n" })).toEqual([
    "README.md: the [tokens] section lists no token, so nothing was checked",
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
  const found = check({
    record: `## [tokens] Tokens\n\n${line}\n${record.split("\n").slice(9, 12).join("\n")}`,
  });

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

test("problems_whenValueDiffersFromTheRecord_reportsIt", () => {
  const changed = base.replace("--base-space-1: 8px", "--base-space-1: 12px");

  expect(check({ base: changed })).toEqual([
    "src/app/theme.css: --step-1 comes to '12px', but [tokens] in README.md gives '8px'",
  ]);
});

test("problems_whenFontNamesAnotherFamily_reportsIt", () => {
  const other = base.replace('"Sans Variable"', '"Serif Variable"');

  expect(check({ base: other })).toEqual([
    `src/app/theme.css: --font-text comes to '"Serif Variable"', but [tokens] in README.md gives '"Sans"'`,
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

test("problems_whenValueHeldTwiceInAGroup_reportsIt", () => {
  const twice = base.replace("--base-space-2: 16px", "--base-space-2: 8px");

  expect(check({ base: twice })).toEqual([
    "src/app/theme.css: --step-2 comes to '8px', but [tokens] in README.md gives '16px'",
    "src/design-system/base.css: --base-space-2 holds the value of --base-space-1, in the same group",
  ]);
});

test("problems_whenCaseAloneDiffersInAGroup_reportsIt", () => {
  const twice = base.replace("}", ";\n  --base-color-dark: #AA0000;\n}");

  expect(check({ base: twice })).toEqual([
    "src/design-system/base.css: --base-color-dark holds the value of --base-color-red, in the same group",
  ]);
});

test("problems_whenValueHeldInTwoGroups_findsNothing", () => {
  // --base-space-2 and --base-size-text hold 16px in the base fixture.
  expect(base).toContain("--base-space-2: 16px");
  expect(check({})).toEqual([]);
});

test("problems_whenDeclaredOutsideRoot_reportsIt", () => {
  const media = `${theme}\n@media (prefers-reduced-motion: reduce) { :root { --step-1: 0px; } }`;

  expect(check({ theme: media })).toEqual([
    "src/app/theme.css: declares --step-1 outside :root, where tokens are not read",
  ]);
});

test("problems_whenBaseHoldsAVar_reportsIt", () => {
  const pointing = base.replace(
    "--base-space-1: 8px",
    "--base-space-1: var(--base-space-2)",
  );

  expect(check({ base: pointing })).toContain(
    "src/design-system/base.css: --base-space-1 holds 'var(--base-space-2)', but a base value is raw",
  );
});

test("problems_whenThemePointsAtItself_reportsItWithoutLooping", () => {
  const loop = theme.replace("var(--base-space-1)", "var(--step-1)");

  expect(check({ theme: loop })).toEqual([
    "src/app/theme.css: --step-1 points at --step-1, which is not a role or base value",
  ]);
});
