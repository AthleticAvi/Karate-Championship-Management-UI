// Fails when the app's theme differs from the [tokens] record in README.md, or a tier of tokens
// holds a raw value or points anywhere but the tier below:
//   node scripts/checkTheme.js
//
// Plain JavaScript: the runtime's types package is not a dependency, and this thin shell is all
// that touches the runtime. The rules live in themeCheck.ts, which is type-checked and tested.

import { join } from "node:path";
import { read } from "../context/tools/lib.ts";
import { problems, sources } from "./themeCheck.ts";

const root = process.cwd();
const text = Object.fromEntries(
  Object.entries(sources).map(([key, path]) => [key, read(join(root, path))]),
);
const reasons = problems(text);
for (const reason of reasons) {
  console.error(reason);
}
if (reasons.length === 0) {
  console.log(
    `${sources.theme}: every name in [tokens], in step with ${sources.record}`,
  );
}
process.exitCode = reasons.length === 0 ? 0 : 1;
