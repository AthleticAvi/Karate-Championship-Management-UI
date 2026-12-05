import { expect, test } from "vitest";
import { problems } from "./commitMessage.ts";

test("problems_whenMessageFollowsTheRules_findsNothing", () => {
  const message =
    "Add login form\n\nWhy it exists.\n\nCo-Authored-By: A <a@example.invalid>\n";

  expect(problems(message)).toEqual([]);
});

test("problems_whenSubjectHasNoActionVerb_reportsIt", () => {
  const found = problems("feat: add login form");

  expect(found).toHaveLength(1);
  expect(found[0]).toMatch(/^start with an action verb: Add, /);
});

test("problems_whenSubjectIsTooLong_reportsItsLength", () => {
  expect(problems(`Add ${"x".repeat(69)}`)).toEqual([
    "subject is 73 characters, the limit is 72",
  ]);
});

test("problems_whenSubjectIsExactlyTheLimit_findsNothing", () => {
  expect(problems(`Add ${"x".repeat(68)}`)).toEqual([]);
});

test("problems_whenSubjectEndsWithFullStop_reportsIt", () => {
  expect(problems("Add login form.")).toEqual([
    "subject ends with a full stop",
  ]);
});

test("problems_whenNoBlankLineFollowsSubject_reportsIt", () => {
  expect(problems("Add login form\nbody")).toEqual([
    "leave a blank line after the subject",
  ]);
});

test("problems_whenBodyIsTooLong_reportsIt", () => {
  expect(problems("Add login form\n\none\ntwo\nthree")).toEqual([
    "body is 3 lines, the limit is 2",
  ]);
});

test("problems_whenBodyIsTwoLinesAndTrailers_findsNothing", () => {
  const message =
    "Add login form\n\none\ntwo\n\nCo-Authored-By: A <a@example.invalid>\nSigned-off-by: B";

  expect(problems(message)).toEqual([]);
});

test("problems_whenMessageIsEmpty_reportsIt", () => {
  expect(problems("# only a comment\n\n")).toEqual(["message is empty"]);
});

test("problems_whenMessageHasWindowsLineEndings_readsTheLines", () => {
  expect(problems("Add login form\r\n\r\nWhy it exists.\r\n")).toEqual([]);
});

test("problems_ignoresEverythingBelowTheScissorsLine", () => {
  const message =
    "Add login form\n\n# ------------------------ >8 ------------------------\none\ntwo\nthree";

  expect(problems(message)).toEqual([]);
});

test("problems_whenHandWrittenMergeSubjectBreaksRules_reportsIt", () => {
  expect(problems("Merge the two timer tests.")).toEqual([
    "subject ends with a full stop",
  ]);
});

test("problems_whenRejectingAutosquash_reportsIt", () => {
  expect(problems("fixup! Add form", true)).toEqual([
    "squash this commit before opening the PR",
  ]);
});

// Each would break a rule if it were written by hand.
test.each([
  "Merge pull request #11 from owner/chore/1-scaffold-the-vite-react-and-typescript-app",
  "fixup! add form.",
  `Revert "${"x".repeat(70)}"`,
  `Reapply "${"x".repeat(70)}"`,
])("problems_skipsSubjectsGitGenerates: %s", (subject) => {
  expect(problems(subject)).toEqual([]);
});
