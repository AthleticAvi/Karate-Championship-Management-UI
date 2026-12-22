/** Text as typed on an Arabic keyboard or a Western one, its digits in Western form. */
export function withWesternDigits(typed: string): string {
  return typed
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x06_60))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06_f0));
}
