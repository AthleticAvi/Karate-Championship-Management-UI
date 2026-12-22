import { expect, test } from "vitest";
import { controlViews } from "./session.ts";

test("controlViews_scorekeeper_hasNoAdminView", () => {
  expect(controlViews("SCOREKEEPER")).toEqual(["scoring", "settings"]);
});

test("controlViews_admin_startsOnScoringAndHasTheAdminView", () => {
  expect(controlViews("ADMIN")).toEqual(["scoring", "admin", "settings"]);
});
