import { expect, test } from "vitest";
import { controlViews, mayChooseDisplayTheme, mayOverrule } from "./session.ts";

test("controlViews_scorekeeper_hasNoAdminView", () => {
  expect(controlViews("SCOREKEEPER")).toEqual(["scoring", "settings"]);
});

test("controlViews_admin_startsOnScoringAndHasTheAdminView", () => {
  expect(controlViews("ADMIN")).toEqual(["scoring", "admin", "settings"]);
});

test("mayChooseDisplayTheme_onlyAnAdmin", () => {
  expect(mayChooseDisplayTheme("ADMIN")).toBe(true);
  expect(mayChooseDisplayTheme("SCOREKEEPER")).toBe(false);
});

test("mayOverrule_onlyAnAdmin", () => {
  expect(mayOverrule("ADMIN")).toBe(true);
  expect(mayOverrule("SCOREKEEPER")).toBe(false);
});
