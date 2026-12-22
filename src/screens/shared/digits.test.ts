import { expect, test } from "vitest";
import { formatNumber } from "./digits.ts";

test("formatNumber_eachSetting_writesItsOwnDigits", () => {
  expect(formatNumber(1205, "western")).toBe("1205");
  expect(formatNumber(1205, "easternArabic")).toBe("١٢٠٥");
});

test("formatNumber_minimumDigits_fillsWithZeros", () => {
  expect(formatNumber(5, "western", 2)).toBe("05");
  expect(formatNumber(5, "easternArabic", 2)).toBe("٠٥");
});
