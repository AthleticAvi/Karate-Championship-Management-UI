// Checks a commit message against context/workflow/git/commits.md. A port of the backend's
// CommitMessageCheck, so both repos enforce the same rule.

const maxSubject = 72;
const maxBodyLines = 2;
const scissorsPrefix = "# ------------------------ >8";
const trailers = ["co-authored-by:", "signed-off-by:"];
const autosquashSubjects = ["fixup! ", "squash! ", "amend! "];
const generatedSubjects = [
  "Merge branch ",
  "Merge pull request ",
  "Merge remote-tracking branch ",
  "Merge tag ",
  'Revert "',
  'Reapply "',
];

const verbs: readonly string[] = [
  "Add",
  "Align",
  "Append",
  "Bump",
  "Capture",
  "Change",
  "Clean",
  "Convert",
  "Correct",
  "Cover",
  "Document",
  "Drop",
  "Enforce",
  "Extract",
  "Fix",
  "Freeze",
  "Harden",
  "Improve",
  "Merge",
  "Migrate",
  "Move",
  "Pin",
  "Port",
  "Reduce",
  "Refactor",
  "Remove",
  "Rename",
  "Replace",
  "Restructure",
  "Revert",
  "Rewrite",
  "Run",
  "Set",
  "Split",
  "Test",
  "Tune",
  "Update",
];

/**
 * Returns every rule the message breaks. A local hook allows autosquash commits; a PR must not
 * carry them to main, so CI passes `rejectAutosquash`.
 */
export function problems(
  message: string,
  rejectAutosquash = false,
): readonly string[] {
  const lines = messageLines(message);
  const subject = lines[0];
  if (subject === undefined) {
    return ["message is empty"];
  }
  if (autosquashSubjects.some((prefix) => subject.startsWith(prefix))) {
    return rejectAutosquash ? ["squash this commit before opening the PR"] : [];
  }
  if (generatedSubjects.some((prefix) => subject.startsWith(prefix))) {
    return [];
  }
  const firstWord = subject.split(/\s+/, 1)[0] ?? "";
  const bodyLines = lines.slice(1).filter((line) => isBodyLine(line)).length;
  const checks = [
    {
      broken: !verbs.includes(firstWord),
      problem: `start with an action verb: ${verbs.join(", ")}`,
    },
    {
      broken: subject.length > maxSubject,
      problem: `subject is ${String(subject.length)} characters, the limit is ${String(maxSubject)}`,
    },
    { broken: subject.endsWith("."), problem: "subject ends with a full stop" },
    {
      broken: lines.length > 1 && lines[1] !== "",
      problem: "leave a blank line after the subject",
    },
    {
      broken: bodyLines > maxBodyLines,
      problem: `body is ${String(bodyLines)} lines, the limit is ${String(maxBodyLines)}`,
    },
  ];
  return checks.filter((check) => check.broken).map((check) => check.problem);
}

function isBodyLine(line: string): boolean {
  const lower = line.toLowerCase();
  return line !== "" && !trailers.some((trailer) => lower.startsWith(trailer));
}

/**
 * The message lines without git comments, the scissors cut, trailing whitespace (a carriage
 * return included) and outer blank lines.
 */
function messageLines(message: string): readonly string[] {
  const all = message.split("\n");
  const cut = all.findIndex((line) => line.startsWith(scissorsPrefix));
  const kept = (cut === -1 ? all : all.slice(0, cut))
    .filter((line) => !line.startsWith("#"))
    .map((line) => line.trimEnd());
  const first = kept.findIndex((line) => line !== "");
  const last = kept.findLastIndex((line) => line !== "");
  return first === -1 ? [] : kept.slice(first, last + 1);
}
