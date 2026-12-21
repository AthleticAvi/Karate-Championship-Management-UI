// Fails when the app's theme differs from the [tokens] record in README.md, or a tier of tokens
// holds a raw value, points anywhere but the tier below, or names a font no imported face has:
//   node scripts/checkTheme.js
//
// Plain JavaScript: it imports the workflow library's tools, which the library owns and which
// do not pass this repo's strict type check. This thin shell is all that touches the runtime. The rules live in themeCheck.ts, which is type-checked and tested.

import { join } from "node:path";
import { read } from "../context/tools/lib.ts";
import { packageImports, problems, sources } from "./themeCheck.ts";

const root = process.cwd();
const text = Object.fromEntries(
  Object.entries(sources).map(([key, path]) => [key, read(join(root, path))]),
);
// The font faces the base values import, as the bundler finds them in node_modules.
const faces = packageImports(text.base).map((path) =>
  read(join(root, "node_modules", path)),
);
const reasons = problems(text, faces);
for (const reason of reasons) {
  console.error(reason);
}
if (reasons.length === 0) {
  console.log(
    `${sources.theme}: every name in [tokens], in step with ${sources.record}`,
  );
}
process.exitCode = reasons.length === 0 ? 0 : 1;
