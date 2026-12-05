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

// CSS comments, which may quote a path that is not imported.
const comment = /\/\*[\s\S]*?\*\//g;

// A relative path in CSS: in url(), or quoted, as @import and `composes: a from "./b.css"` write it.
const relativePath = /(?:url\(\s*["']?|["'])(\.{1,2}\/[^"')\s]*)/g;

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

/** Lower case, with camelCase split into words, so `termColor` names `term` as `term-color` does. */
function words(text: string): string {
  return text.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

function pathsOutside(file: SourceFile, resolve: Resolver): string[] {
  return (
    [...file.text.replace(comment, "").matchAll(relativePath)]
      // The one capture group: the path.
      .flatMap((match) => match.slice(1))
      .filter(
        (path) => !resolve(file.path, path).startsWith(`${designSystem}/`),
      )
      .map(
        (path) =>
          `${file.path}: '${path}' reaches outside ${designSystem}, which imports nothing from the app`,
      )
  );
}
