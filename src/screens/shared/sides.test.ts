import { expect, test } from "vitest";
import { sidesFromLeft } from "./sides.ts";

test("sidesFromLeft_eitherSetting_putsThatSideFirst", () => {
  expect(sidesFromLeft("AO")).toEqual(["AO", "AKA"]);
  expect(sidesFromLeft("AKA")).toEqual(["AKA", "AO"]);
});
