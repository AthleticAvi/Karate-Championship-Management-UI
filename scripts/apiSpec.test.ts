import { expect, test } from "vitest";
import { backendSpec, compareSpecs } from "./apiSpec.ts";

test("backendSpec_whenBackendDirIsSet_pointsAtItsSpec", () => {
  expect(backendSpec("../backend")).toBe("../backend/api/openapi.yaml");
});

test.each([undefined, ""])(
  "backendSpec_whenBackendDirIs%j_isUndefined",
  (backendDir) => {
    expect(backendSpec(backendDir)).toBeUndefined();
  },
);

test("compareSpecs_whenEqual_passes", () => {
  expect(compareSpecs("openapi: 3.1.0\n", "openapi: 3.1.0\n").exitCode).toBe(0);
});

test("compareSpecs_whenDifferent_failsAndNamesTheFix", () => {
  const outcome = compareSpecs("openapi: 3.1.0\n", "openapi: 3.1.1\n");

  expect(outcome.exitCode).toBe(1);
  expect(outcome.message).toContain("npm run api:refresh");
});

test("compareSpecs_whenOnlyLineEndingsDiffer_fails", () => {
  expect(compareSpecs("a: 1\n", "a: 1\r\n").exitCode).toBe(1);
});
