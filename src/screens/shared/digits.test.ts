import { expect, test } from "vitest";
import { formatDuration, formatNumber } from "./digits.ts";

test("formatNumber_eachSetting_writesItsOwnDigits", () => {
  expect(formatNumber(1205, "western")).toBe("1205");
  expect(formatNumber(1205, "easternArabic")).toBe("١٢٠٥");
});

test("formatNumber_minimumDigits_fillsWithZeros", () => {
  expect(formatNumber(5, "western", 2)).toBe("05");
  expect(formatNumber(5, "easternArabic", 2)).toBe("٠٥");
});

test("formatDuration_aLength_isMinutesAndTwoDigitSeconds", () => {
  expect(formatDuration(90_000)).toBe("1:30");
  expect(formatDuration(125_000)).toBe("2:05");
  expect(formatDuration(45_000)).toBe("0:45");
});
