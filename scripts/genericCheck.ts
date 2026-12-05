// Keeps the design system generic, so it can move out of this app as it is: no project term in a
// file's path or content, and no CSS path that reaches outside its folder. dependency-cruiser
// checks the imports of script files there; it does not read CSS.

export const designSystem = "src/design-system";

/** A file under the design system: its path from the repo root, with forward slashes. */
export type SourceFile = { readonly path: string; readonly text: string };

/** The terms found in a lower-case text, as whole words: `found` in context/tools/terms.ts. */
export type Matcher = (terms: string[], text: string) => string[];

/** A relative path written in a file, resolved from the repo root, with forward slashes. */
export type Resolver = (file: string, path: string) => string;

// A string or a comment. Comments go, since they may quote a path that is not imported; strings
// stay, and a "/*" inside one starts no comment.
const stringOrComment = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g;

// A path CSS loads: in url(), after @import, or after `from` in `composes: a from "./b.css"`.
const loadedPath =
  /url\(\s*["']?([^"')\s]+)["']?\s*\)|@import\s+["']([^"']+)["']|\bfrom\s+["']([^"']+)["']/gi;

/** Every reason the design system is not generic. */
export function problems(
  files: readonly SourceFile[],
  terms: string[],
  found: Matcher,
  resolve: Resolver,
): string[] {
  if (files.length === 0) {
    return [`${designSystem}: no file found, so nothing was checked`];
  }
  return files.flatMap((file) => [
    ...found(terms, words(file.path)).map(
      (term) => `${file.path}: the file name names the project term '${term}'`,
    ),
    ...found(terms, words(file.text)).map(
      (term) => `${file.path}: names the project term '${term}'`,
    ),
    ...(file.path.endsWith(".css") ? pathsOutside(file, resolve) : []),
  ]);
}

/**
 * Lower case, split into words at camelCase, acronyms, digits and underscores, so `termColor`,
 * `TERMColor`, `term2` and `color_term` name `term` as `term-color` does.
 */
function words(text: string): string {
  return text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[\d_]+/g, " ")
    .toLowerCase();
}

/** A path from the root, as the bundler reads `/src/...`, or else relative to the file. */
function inside(path: string, file: string, resolve: Resolver): boolean {
  const resolved = path.startsWith("/") ? path.slice(1) : resolve(file, path);
  return resolved.startsWith(`${designSystem}/`);
}

function pathsOutside(file: SourceFile, resolve: Resolver): string[] {
  return (
    [
      ...file.text
        .replace(stringOrComment, (token) =>
          token.startsWith("/*") ? "" : token,
        )
        .matchAll(loadedPath),
    ]
      // Each match sets one of the three groups: the path.
      .flatMap((match) =>
        [match[1], match[2], match[3]].filter((path) => path !== undefined),
      )
      .filter((path) => !inside(path, file.path, resolve))
      .map(
        (path) =>
          `${file.path}: '${path}' reaches outside ${designSystem}, which imports nothing from the app`,
      )
  );
}
