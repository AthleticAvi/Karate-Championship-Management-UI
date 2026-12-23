// Fails when the app's names or a theme's values differ from the [tokens] record in README.md, when
// a theme of the settings has no file or lacks a value, when a component draws with a name nothing
// declares, or when a tier of tokens holds a raw value, points anywhere but the tier below, or names
// a font no imported face has:
//   node scripts/checkTheme.js
//
// Plain JavaScript: it imports the workflow library's tools, which the library owns and which
// do not pass this repo's strict type check. This thin shell is all that touches the runtime. The rules live in themeCheck.ts, which is type-checked and tested.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { filesUnder, read, rel } from "../context/tools/lib.ts";
import {
  optionsIn,
  packageImports,
  problems,
  settingsFile,
  sources,
  themeFile,
} from "./themeCheck.ts";

const root = process.cwd();
const text = Object.fromEntries(
  Object.entries(sources).map(([key, path]) => [key, read(join(root, path))]),
);
// The font faces the base values import, as the bundler finds them in node_modules.
const faces = packageImports(text.base).map((path) =>
  read(join(root, "node_modules", path)),
);
const settings = read(join(root, settingsFile));
const themes = optionsIn(settings, "themes");
const cornerStyles = optionsIn(settings, "cornerStyles");
const styled = filesUnder(join(root, "src/screens"))
  .filter((path) => /\.(css|tsx)$/.test(path))
  .concat(join(root, "src/app/page.css"));
const reasons = problems(
  {
    ...text,
    themes: Object.fromEntries(
      themes.map((name) => {
        const path = join(root, themeFile(name));
        return [name, existsSync(path) ? read(path) : undefined];
      }),
    ),
    cornerStyles,
    components: Object.fromEntries(
      styled.map((path) => [rel(root, path), read(path)]),
    ),
  },
  faces,
);
for (const reason of reasons) {
  console.error(reason);
}
if (reasons.length === 0) {
  console.log(
    `${sources.names}: every name in [tokens], in step with ${sources.record}, with ${themes.join(" and ")}, ${cornerStyles.join(" and ")}`,
  );
}
process.exitCode = reasons.length === 0 ? 0 : 1;
