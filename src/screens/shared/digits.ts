import type { Settings } from "../../business/settings.ts";

// The digits are a setting of their own, whatever the language: [texts] in README.md.
const locales = {
  western: "ar-u-nu-latn",
  easternArabic: "ar-u-nu-arab",
} as const satisfies Record<Settings["digits"], string>;

export function formatNumber(
  value: number,
  digits: Settings["digits"],
  minimumIntegerDigits = 1,
): string {
  return new Intl.NumberFormat(locales[digits], {
    minimumIntegerDigits,
    useGrouping: false,
  }).format(value);
}
