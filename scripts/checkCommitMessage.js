// Runs the commit message check on a message file. The commit-msg hook and CI both call it:
//   node scripts/checkCommitMessage.js [--reject-autosquash] MESSAGE_FILE
//
// Plain JavaScript: the runtime's types package is not a dependency, and this thin shell is all
// that touches the runtime. The rules live in commitMessage.ts, which is type-checked and tested.

import { readFileSync } from "node:fs";
import { problems } from "./commitMessage.ts";

const args = process.argv.slice(2);
const files = args.filter((arg) => !arg.startsWith("--"));
const messageFile = files[0];
if (files.length !== 1 || messageFile === undefined) {
  throw new Error(
    "usage: node scripts/checkCommitMessage.js [--reject-autosquash] MESSAGE_FILE",
  );
}

const found = problems(
  readFileSync(messageFile, "utf8"),
  args.includes("--reject-autosquash"),
);
for (const problem of found) {
  console.error(problem);
}
process.exitCode = found.length === 0 ? 0 : 1;
