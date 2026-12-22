import { expect, test } from "vitest";
import { passwordProblem, usernameProblem } from "./account.ts";

test.each([
  ["", "missing"],
  ["a.b_c-9", undefined],
  ["a".repeat(64), undefined],
  ["a".repeat(65), "invalid"],
  ["a b", "invalid"],
  ["حكم", "invalid"],
])("usernameProblem_%s_is%s", (username, problem) => {
  expect(usernameProblem(username)).toBe(problem);
});

test.each([
  ["", "missing"],
  ["   ", "missing"],
  ["a".repeat(72), undefined],
  ["a".repeat(73), "tooLong"],
  // Two bytes a letter in UTF-8: the backend's hash takes 72 bytes.
  ["ك".repeat(36), undefined],
  ["ك".repeat(37), "tooLong"],
])("passwordProblem_%s_is%s", (password, problem) => {
  expect(passwordProblem(password)).toBe(problem);
});
