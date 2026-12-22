import { expect, test } from "vitest";
import { controlViews, mayVoid } from "./session.ts";

test("controlViews_scorekeeper_hasNoAdminView", () => {
  expect(controlViews("SCOREKEEPER")).toEqual(["scoring", "settings"]);
});

test("controlViews_admin_startsOnScoringAndHasTheAdminView", () => {
  expect(controlViews("ADMIN")).toEqual(["scoring", "admin", "settings"]);
});

test("mayVoid_onlyAnAdmin", () => {
  expect(mayVoid("ADMIN")).toBe(true);
  expect(mayVoid("SCOREKEEPER")).toBe(false);
});
