import { getI18n } from "react-i18next";
import { beforeAll, expect, test } from "vitest";
const html = document.documentElement;
let onLoad: { lang: string | null; dir: string | null };

// The entry point, as the page loads it: it starts the translations and has <html> follow them.
// What it set is read here, so the tests pass in any order.
beforeAll(async () => {
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  await import("./main.tsx");
  onLoad = { lang: html.getAttribute("lang"), dir: html.getAttribute("dir") };
});

test("entryPoint_load_setsArabicRightToLeft", () => {
  expect(onLoad).toEqual({ lang: "ar", dir: "rtl" });
});

test("entryPoint_switchToEnglish_setsEnglishLeftToRight", async () => {
  await getI18n().changeLanguage("en");

  expect(html).toHaveAttribute("lang", "en");
  expect(html).toHaveAttribute("dir", "ltr");
});
