// Compares the API spec copy with the backend's, or refreshes it from there:
//   node scripts/apiSpec.js check     fails when the copy differs; skipped without BACKEND_DIR
//   node scripts/apiSpec.js refresh   copies the backend's spec over the copy
// BACKEND_DIR is the backend repo's folder.
//
// Plain JavaScript: the runtime's types package is not a dependency, and this thin shell is all
// that touches the runtime. The decisions live in apiSpec.ts, which is type-checked and tested.

import { copyFileSync, readFileSync } from "node:fs";
import { backendSpec, compareSpecs, specCopy } from "./apiSpec.ts";

const mode = process.argv[2];
const backend = backendSpec(process.env.BACKEND_DIR);

if (mode === "check") {
  if (backend === undefined) {
    console.log(
      `BACKEND_DIR is not set: ${specCopy} was not compared with the backend's spec`,
    );
  } else {
    const outcome = compareSpecs(
      readFileSync(specCopy, "utf8"),
      readFileSync(backend, "utf8"),
    );
    (outcome.exitCode === 0 ? console.log : console.error)(outcome.message);
    process.exitCode = outcome.exitCode;
  }
} else if (mode === "refresh") {
  if (backend === undefined) {
    throw new Error(
      "set BACKEND_DIR to the backend repo's folder to refresh the spec copy",
    );
  }
  copyFileSync(backend, specCopy);
  console.log(`${specCopy} refreshed from ${backend}`);
} else {
  throw new Error("usage: node scripts/apiSpec.js check|refresh");
}
