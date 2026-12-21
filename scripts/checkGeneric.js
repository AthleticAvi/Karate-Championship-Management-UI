// Fails when the design system names a project term, or a CSS file there reaches outside it:
//   node scripts/checkGeneric.js [--project-terms "a,b"]
// The terms are the manifest's projectTerms, matched by the workflow library's own matcher.
//
// Plain JavaScript: it imports the workflow library's tools, which the library owns and which
// do not pass this repo's strict type check. This thin shell is all that touches the runtime. The rules live in genericCheck.ts, which is type-checked and tested.

import { dirname, join, resolve } from "node:path";
import { filesUnder, read, rel, settings } from "../context/tools/lib.ts";
import { found } from "../context/tools/terms.ts";
import { designSystem, problems } from "./genericCheck.ts";

const root = process.cwd();
const files = filesUnder(join(root, designSystem)).map((path) => ({
  path: rel(root, path),
  text: read(path),
}));
const reasons = problems(
  files,
  settings(root, process.argv.slice(2)).projectTerms,
  found,
  (file, path) => rel(root, resolve(dirname(join(root, file)), path)),
);
for (const reason of reasons) {
  console.error(reason);
}
if (reasons.length === 0) {
  console.log(`${designSystem}: ${files.length} files, no project term`);
}
process.exitCode = reasons.length === 0 ? 0 : 1;
