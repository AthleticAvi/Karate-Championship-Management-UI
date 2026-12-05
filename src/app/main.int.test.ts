import { getI18n } from "react-i18next";
import { beforeAll, expect, test } from "vitest";
const html = document.documentElement;

// The entry point, as the page loads it: it starts the translations and has <html> follow them.
beforeAll(async () => {
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  await import("./main.tsx");
});

test("entryPoint_load_setsArabicRightToLeft", () => {
  expect(html).toHaveAttribute("lang", "ar");
  expect(html).toHaveAttribute("dir", "rtl");
});

test("entryPoint_switchToEnglish_setsEnglishLeftToRight", async () => {
  await getI18n().changeLanguage("en");

  expect(html).toHaveAttribute("lang", "en");
  expect(html).toHaveAttribute("dir", "ltr");
});
