import { expect, test } from "vitest";
import { problems } from "./genericCheck.ts";

// Stand in for the library's whole-word matcher, with its pattern, and the runtime's path
// resolution, which type-checking cannot reach without the runtime's types. The real ones run in
// npm run check:generic.
function words(terms: string[], text: string): string[] {
  return terms.filter((term) =>
    new RegExp(`(?<![\\w])${term}(?![\\w])`).test(text),
  );
}

// Resolves against the file's folder, enough for the paths below.
function resolve(file: string, path: string): string {
  const segments = file.split("/").slice(0, -1);
  for (const segment of path.split("/")) {
    if (segment === "..") {
      segments.pop();
    } else if (segment !== ".") {
      segments.push(segment);
    }
  }
  return segments.join("/");
}

const terms = ["acme"];

function css(path: string, text: string) {
  return { path: `src/design-system/${path}`, text };
}

test("problems_whenGeneric_findsNothing", () => {
  const files = [
    css("base.css", ':root { --color-red: red; }\n@import "./roles.css";'),
  ];

  expect(problems(files, terms, words, resolve)).toEqual([]);
});

test("problems_whenNoFile_reportsNothingChecked", () => {
  expect(problems([], terms, words, resolve)).toEqual([
    "src/design-system: no file found, so nothing was checked",
  ]);
});

test("problems_whenTermInFileName_reportsIt", () => {
  expect(problems([css("acme.css", "")], terms, words, resolve)).toEqual([
    "src/design-system/acme.css: the file name names the project term 'acme'",
  ]);
});

test("problems_whenTermInCamelCaseFileName_reportsIt", () => {
  expect(problems([css("acmeTokens.css", "")], terms, words, resolve)).toEqual([
    "src/design-system/acmeTokens.css: the file name names the project term 'acme'",
  ]);
});

test.each([
  ":root { --color-ACME: red; }",
  ".acme-button {}",
  ".acmeButton {}",
  ":root { --colorAcme: red; }",
  ":root { --ACMEColor: red; }",
  ":root { --color_acme: red; }",
  ":root { --acme2: red; }",
])("problems_whenTermInContent%#_reportsIt", (text) => {
  expect(problems([css("base.css", text)], terms, words, resolve)).toEqual([
    "src/design-system/base.css: names the project term 'acme'",
  ]);
});

test.each([
  '@import "../app/theme.css";',
  "@import '../../theme.css';",
  "a { background: url(../app/image.png); }",
  'a { composes: b from "./x/../../app/c.module.css"; }',
  '@import "x/../../app/theme.css";',
  "a { background: URL(../app/image.png); }",
  '@import "/src/app/theme.css";',
  'a { content: "/*"; } @import "../app/theme.css"; /* note */',
])("problems_whenCssPathLeavesTheFolder%#_reportsIt", (text) => {
  const found = problems([css("base.css", text)], terms, words, resolve);

  expect(found).toHaveLength(1);
  expect(found[0]).toMatch(
    /^src\/design-system\/base\.css: '.+' reaches outside src\/design-system/,
  );
});

test.each([
  '@import "./roles.css";',
  'a { background: url("./images/a.png"); }',
  '@import "@fontsource-variable/x/wght.css";',
  '@import "/src/design-system/roles.css";',
  'a { background: url("data:image/png;base64,AAAA"); }',
  "a { background: url(#shape); }",
  'a { content: "../app/theme.css"; }',
])("problems_whenCssPathStaysInside%#_findsNothing", (text) => {
  expect(problems([css("base.css", text)], terms, words, resolve)).toEqual([]);
});

test("problems_whenPathOnlyInComment_findsNothing", () => {
  const files = [css("base.css", '/* not @import "../app/theme.css"; */')];

  expect(problems(files, terms, words, resolve)).toEqual([]);
});

test("problems_whenSubfolderPathClimbsBackInside_findsNothing", () => {
  const files = [css("parts/a.css", '@import "../base.css";')];

  expect(problems(files, terms, words, resolve)).toEqual([]);
});

test("problems_whenScriptLeavesTheFolder_leavesItToTheArchitectureTest", () => {
  const files = [css("index.ts", 'import "../app/theme.css";')];

  expect(problems(files, terms, words, resolve)).toEqual([]);
});
