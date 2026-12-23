import { expect, test } from "vitest";
import {
  optionsIn,
  packageImports,
  problems,
  type Sources,
} from "./themeCheck.ts";

const record = `# App

## [tokens] Tokens

**Color**

| Token          | Value     | Use     |
| -------------- | --------- | ------- |
| \`--color-one\`  | \`#AA0000\` | a side  |
| \`--font-text\`  | \`"Sans Variable", Tahoma, sans-serif\` | text |
| \`--step-1\` to \`--step-2\` | \`8px\`, \`16px\` | a grid |

| Token | Value | Sharp | Use |
| ----- | ----- | ----- | --- |
| \`--box-corner\` | \`8px\` | \`16px\` | a box |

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

const names = `:where(:root, [data-theme]) {
  --color-one: var(--role-primary);
  --font-text: var(--base-font-family-sans);
  --step-1: var(--base-space-1);
  --step-2: var( --base-space-2 );
  --box-corner: var(--role-corner);
}`;

const day = `:root:not([data-theme]),
[data-theme="day"] { color-scheme: light; --role-primary: var(--base-color-red); --role-corner: var(--base-space-1); }`;

const corners = `:root[data-corners="sharp"], [data-corners="sharp"] [data-theme] { --role-corner: var(--base-space-2); }`;

// The face the fixture's base imports, as its package registers it.
const faces = [
  "@font-face { font-family: 'Sans Variable'; src: url(./files/sans.woff2); }",
];

const inStep: Sources = {
  record,
  base,
  names,
  corners,
  themes: { day },
  cornerStyles: ["round", "sharp"],
  components: {},
};

function check(
  changes: Partial<Sources>,
  registered: readonly string[] = faces,
): string[] {
  return problems({ ...inStep, ...changes }, registered);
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
    check({
      record: "# App\n",
      themes: { day: day.replace("var(--base-color-red)", "#aa0000") },
    }),
  ).toEqual([
    "README.md: no [tokens] section, so no name or value was checked",
    "src/app/themes/day.css: --role-primary holds '#aa0000', not var() of a base value",
  ]);
});

test("problems_whenSectionIsLast_readsItToTheEnd", () => {
  const last = `## [tokens] Tokens${String(/## \[tokens\] Tokens([\s\S]*?)## \[next\]/.exec(record)?.[1])}`;

  expect(check({ record: last })).toEqual([]);
  expect(
    check({ record: last.replace("`8px` | `16px`", "`8px` | `9px`") }),
  ).toHaveLength(1);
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
    record: `## [tokens] Tokens\n\n| Token | Value | Use |\n${line}\n`,
  });

  expect(found).toContain(`README.md: the [tokens] row ${reason}`);
});

test("problems_whenThemeMissesAName_reportsIt", () => {
  const without = names.replace(
    "  --font-text: var(--base-font-family-sans);\n",
    "",
  );

  expect(check({ names: without })).toEqual([
    "src/app/theme.css: misses --font-text, which [tokens] in README.md lists",
  ]);
});

test("problems_whenThemeHoldsAnExtraName_reportsIt", () => {
  const extra = names.replace("}", "  --color-two: var(--role-primary);\n}");

  expect(check({ names: extra })).toEqual([
    "src/app/theme.css: declares --color-two, which [tokens] in README.md does not list",
  ]);
});

test.each([
  "#aa0000",
  "var(--role-primary, #aa0000)",
  "color-mix(in srgb, var(--role-primary), white)",
])("problems_whenThemeHoldsARawValue%#_reportsIt", (value) => {
  const raw = names.replace("var(--role-primary)", value);

  expect(check({ names: raw })).toContain(
    `src/app/theme.css: --color-one holds '${value}', not var() of a role or base value`,
  );
});

test("problems_whenThemeHoldsARawValueForARole_reportsIt", () => {
  const raw = day.replace("var(--base-color-red)", "#aa0000");

  expect(check({ themes: { day: raw } })).toContain(
    "src/app/themes/day.css: --role-primary holds '#aa0000', not var() of a base value",
  );
});

test("problems_whenRolePointsAtARole_reportsIt", () => {
  const chained = day.replace("var(--base-color-red)", "var(--role-corner)");

  expect(check({ themes: { day: chained } })).toContain(
    "src/app/themes/day.css: --role-primary points at --role-corner, which is not a base value",
  );
});

test("problems_whenThemePointsAtAnUndeclaredName_reportsIt", () => {
  const typo = names.replace("var(--role-primary)", "var(--role-primray)");

  expect(check({ names: typo })).toEqual([
    "src/app/theme.css: --color-one points at --role-primray, which is not a role or base value",
    "src/app/theme.css: no name points at --role-primary",
  ]);
});

test("problems_whenThemePointsAtItsOwnName_reportsIt", () => {
  const own = names.replace("var(--base-space-1)", "var(--step-2)");

  expect(check({ names: own })).toEqual([
    "src/app/theme.css: --step-1 points at --step-2, which is not a role or base value",
    "src/app/theme.css: --step-1 comes to '16px', but [tokens] in README.md gives '8px'",
  ]);
});

test("problems_whenThemePointsAtItself_reportsItWithoutLooping", () => {
  const loop = names.replace("var(--base-space-1)", "var(--step-1)");

  expect(check({ names: loop })).toEqual([
    "src/app/theme.css: --step-1 points at --step-1, which is not a role or base value",
  ]);
});

test("problems_whenValueDiffersFromTheRecord_reportsIt", () => {
  const changed = base.replace("--base-space-1: 8px", "--base-space-1: 12px");

  expect(check({ base: changed })).toEqual([
    "src/app/theme.css: --step-1 comes to '12px', but [tokens] in README.md gives '8px'",
    "src/app/theme.css: --box-corner comes to '12px' with 'day', but [tokens] in README.md gives '8px'",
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

test("problems_whenThemeSetsANameNobodyHas_reportsIt", () => {
  const typo = day.replace("}", " --colour-one: var(--base-color-red); }");

  expect(check({ themes: { day: typo } })).toEqual([
    "src/app/themes/day.css: --colour-one is not named --role-*, nor as a name of src/app/theme.css",
  ]);
});

test("problems_whenCornersSetMoreThanRoles_reportsIt", () => {
  const more = corners.replaceAll("}", " --step-1: var(--base-space-1); }");

  expect(check({ corners: more })).toEqual([
    "src/app/corners.css: --step-1 is not named --role-*",
  ]);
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
  const twice = names.replace("}", "  --step-1: var(--base-space-1);\n}");

  expect(check({ names: twice })).toEqual([
    "src/app/theme.css: declares --step-1 again, first in src/app/theme.css",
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
  const media = `${names}\n@media (prefers-reduced-motion: reduce) { :root { --step-1: 0px; } }`;

  expect(check({ names: media })).toEqual([
    "src/app/theme.css: declares --step-1 outside :where(:root, [data-theme]), where it is not read",
  ]);
});

test("problems_whenStringHoldsBracesOrSemicolons_keepsItWhole", () => {
  const strings = `@font-face { font-family: "a}b"; }\n${base.replace(
    "}",
    ';\n  --base-color-mark: url("data:image/svg+xml;utf8,<svg>{}</svg>");\n}',
  )}`;

  expect(check({ base: strings })).toEqual([]);
});

// The fixture with a second theme: the one color changes, the rest stays.
const night = `[data-theme="night"] { color-scheme: dark; --role-primary: var(--base-color-pink); --role-corner: var(--base-space-1); }`;
const twoThemes = {
  record: record.replace(
    "**Settings",
    "| Token | Night | Use |\n| --- | --- | --- |\n| `--color-one` | `#FFEEEE` | a side |\n\n**Settings",
  ),
  base: base.replace("}", ";\n  --base-color-pink: #ffeeee;\n}"),
  themes: { day, night },
} as const;

test("problems_whenTwoThemesInStep_findsNothing", () => {
  expect(check(twoThemes)).toEqual([]);
});

test("problems_whenAThemesValueDiffersFromTheRecord_reportsIt", () => {
  const { record: both } = twoThemes;

  expect(
    check({ ...twoThemes, record: both.replace("#FFEEEE", "#FFFFFF") }),
  ).toEqual([
    "src/app/theme.css: --color-one comes to '#ffeeee' with 'night', but [tokens] in README.md gives '#FFFFFF'",
  ]);
});

test("problems_whenAThemeChangesAValueRecordedOnce_reportsIt", () => {
  expect(check({ ...twoThemes, record })).toEqual([
    "src/app/theme.css: --color-one comes to '#ffeeee' with 'night', but [tokens] in README.md gives '#AA0000'",
  ]);
});

test("problems_whenAThemeHasNoTableOfItsOwn_isHeldToTheValueForAll", () => {
  const dusk = night.replaceAll("night", "dusk");

  expect(check({ ...twoThemes, themes: { day, night, dusk } })).toEqual([
    "src/app/theme.css: --color-one comes to '#ffeeee' with 'dusk', but [tokens] in README.md gives '#AA0000'",
  ]);
});

test("problems_whenANameIsRecordedForOneThemeOnly_reportsTheOthers", () => {
  const only = twoThemes.record.replace(/\| `--color-one` {2}\|.*\n/, "");

  expect(check({ ...twoThemes, record: only })).toEqual([
    "README.md: [tokens] gives --color-one no value with 'day'",
  ]);
});

test("problems_whenCornersChangeARoleNoThemeFills_reportsIt", () => {
  const typo = corners.replace("}", " --role-cornr: var(--base-space-2); }");

  expect(check({ corners: typo })).toContain(
    "'sharp' changes --role-cornr, which no theme fills",
  );
});

test("problems_whenAFaceIsInTheBaseItself_findsIt", () => {
  const own = `${base.replace('"Sans Variable"', '"Own Variable"')}
@font-face { font-family: "Own Variable"; src: url("own.woff2"); }`;

  expect(
    check({
      base: own,
      record: record.replace('"Sans Variable"', '"Own Variable"'),
    }),
  ).toEqual([]);
});

test("problems_whenAThemeHasNoFile_reportsIt", () => {
  expect(check({ ...twoThemes, themes: { day, night: undefined } })).toContain(
    "src/app/themes/night.css: missing, though the settings offer 'night'",
  );
});

test("problems_whenAThemeMisspellsARole_reportsItMissingAndTheOtherUnused", () => {
  const typo = night.replace("--role-primary", "--role-primray");

  expect(check({ ...twoThemes, themes: { day, night: typo } })).toEqual(
    expect.arrayContaining([
      "'night' gives no --role-primary, which 'day' does",
      "'day' gives no --role-primray, which 'night' does",
      "src/app/theme.css: no name points at --role-primray",
    ]),
  );
});

test("problems_whenAThemeSetsAComponentsOwnName_takesItOverTheRole", () => {
  const own = night.replace("}", " --step-1: var(--base-space-2); }");

  expect(check({ ...twoThemes, themes: { day, night: own } })).toEqual([
    "src/app/theme.css: --step-1 comes to '16px' with 'night', but [tokens] in README.md gives '8px'",
  ]);
});

test("problems_whenTheDefaultThemeSetsAComponentsOwnName_keepsItToThatTheme", () => {
  const own = day.replace("}", " --step-1: var(--base-space-2); }");

  // The other theme still takes the name's own value, so it is not in the list.
  expect(check({ ...twoThemes, themes: { day: own, night } })).toEqual([
    "src/app/theme.css: --step-1 comes to '16px' with 'day', but [tokens] in README.md gives '8px'",
  ]);
  expect(
    check({
      ...twoThemes,
      themes: { day: own, night },
      record: twoThemes.record.replace(
        "**Settings",
        "| Token | Day | Use |\n| --- | --- | --- |\n| `--step-1` | `16px` | x |\n\n**Settings",
      ),
    }),
  ).toEqual([]);
});

// The fixture with the board's rows: a shared list for all, and the second theme's own.
const ownRows = "[name] 10px [score] 20px";
const withRows = {
  ...twoThemes,
  record: twoThemes.record
    .replace(
      "| `--color-one`  |",
      "| `--board-rows` | `[score] 30px` | rows |\n| `--color-one`  |",
    )
    .replace(
      "| `--color-one` | `#FFEEEE`",
      `| \`--board-rows\` | \`${ownRows}\` | rows |\n| \`--color-one\` | \`#FFEEEE\``,
    ),
  base: twoThemes.base.replace(/\}$/, "  --base-rows-one: [score] 30px;\n}"),
  names: names.replace("}", "  --board-rows: var(--base-rows-one);\n}"),
};

function checkRows(rows: string): string[] {
  const own = night.replace("}", ` --board-rows: ${rows}; }`);
  return check({ ...withRows, themes: { day, night: own } });
}

test("problems_whenAThemeWritesItsOwnRows_findsNothing", () => {
  expect(checkRows("[name]  10px\n  [score] 20px")).toEqual([]);
});

test("problems_whenAThemesOwnRowsDifferFromTheRecord_reportsIt", () => {
  expect(checkRows("[score] 20px")).toEqual([
    `src/app/theme.css: --board-rows comes to '[score] 20px' with 'night', but [tokens] in README.md gives '${ownRows}'`,
  ]);
});

test("problems_whenAThemesRowsPointAtNoList_reportsIt", () => {
  expect(checkRows("var(--base-rows-two)")).toContain(
    "src/app/themes/night.css: --board-rows points at --base-rows-two, which is not a base value",
  );
});

test("problems_whenAThemesOwnRowsMixInAVar_reportsIt", () => {
  expect(checkRows("[name] var(--base-space-1) [score] 20px")).toContain(
    "src/app/themes/night.css: --board-rows holds '[name] var(--base-space-1) [score] 20px', not var() of a base value",
  );
});

test("problems_whenTheRowsForAllAreRaw_reportsIt", () => {
  const raw = withRows.names.replace("var(--base-rows-one)", "[score] 30px");
  const own = night.replace("}", ` --board-rows: ${ownRows}; }`);

  expect(
    check({ ...withRows, names: raw, themes: { day, night: own } }),
  ).toEqual([
    "src/app/theme.css: --board-rows holds '[score] 30px', not var() of a role or base value",
  ]);
});

test("problems_whenAThemeIsUnderAnotherSelector_reportsIt", () => {
  const other = night.replace('"night"', '"nihgt"');

  expect(check({ ...twoThemes, themes: { day, night: other } })).toContain(
    'src/app/themes/night.css: declares --role-primary outside [data-theme="night"], where it is not read',
  );
});

test("problems_whenAThemeGivesNoColorScheme_reportsIt", () => {
  const without = day.replace("color-scheme: light;", "");

  expect(check({ themes: { day: without } })).toEqual([
    "src/app/themes/day.css: gives no color-scheme, which the browser's own parts follow",
  ]);
});

test("problems_whenACornerStyleDiffersFromTheRecord_reportsIt", () => {
  const same = corners.replace("--base-space-2", "--base-space-1");

  expect(check({ corners: same })).toEqual([
    "src/app/theme.css: --box-corner comes to '8px' with 'day', 'sharp', but [tokens] in README.md gives '16px'",
  ]);
});

test("problems_whenAComponentDrawsWithAnUnknownName_reportsIt", () => {
  const components = {
    "a.css":
      ".a { --own: 1; color: var(--color-one); inset: var(--own) var(--set-in-b); margin: var(--colour-one); }",
    "b.tsx": 'style={{ "--set-in-b": 2 }}',
    "c.css": ".c { inset: var(--anything, 1); color: var(--role-primary); }",
  };

  expect(check({ components })).toEqual([
    "a.css: draws with --colour-one, which nothing declares",
    "c.css: draws with --role-primary, which nothing declares",
  ]);
});

test("problems_whenARowIsInNoTable_reportsIt", () => {
  expect(
    check({ record: "## [tokens] Tokens\n\n| `--a` | `8px` | x |" }),
  ).toContain(
    "README.md: the [tokens] row '`--a`' is in no table with the headings Token and Use",
  );
});

test("optionsIn_listOnOneLineOrMore_readsEachOption", () => {
  const settings = `export const sides = ["left"] as const;
export const themes = [
  "day",
  "night",
] as const;`;

  expect(optionsIn(settings, "themes")).toEqual(["day", "night"]);
  expect(() => optionsIn(settings, "corners")).toThrow(
    "src/business/settings.ts has no list named corners",
  );
});

test("packageImports_whenBaseImports_listsOnlyPackages", () => {
  const css = `@import "@fontsource-variable/a/wght.css";
@import './roles.css';
@import "/src/app/themes/day.css";
/* @import "commented/out.css"; */
@import 'b/index.css';`;

  expect(packageImports(css)).toEqual([
    "@fontsource-variable/a/wght.css",
    "b/index.css",
  ]);
});
