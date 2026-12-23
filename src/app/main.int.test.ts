import { getI18n } from "react-i18next";
import { beforeAll, expect, test } from "vitest";
import { settingsKey } from "../gateways/storedSettings.ts";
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

test("entryPoint_anotherWindowChoosesALanguage_followsIt", async () => {
  // Whatever an earlier test left: the change below has to be what makes it English.
  await getI18n().changeLanguage("ar");
  const frame = document.createElement("iframe");
  document.body.append(frame);

  // The one test file that writes the app's own key.
  frame.contentWindow?.localStorage.setItem(
    settingsKey,
    JSON.stringify({ language: "en" }),
  );

  await expect.poll(() => html.getAttribute("lang")).toBe("en");
  window.localStorage.removeItem(settingsKey);
  frame.remove();
});

test("entryPoint_anotherWindowChoosesALook_followsIt", async () => {
  expect(html).toHaveAttribute("data-theme", "refined");
  const frame = document.createElement("iframe");
  document.body.append(frame);

  frame.contentWindow?.localStorage.setItem(
    settingsKey,
    JSON.stringify({ theme: "light", corners: "square" }),
  );

  await expect.poll(() => html.getAttribute("data-theme")).toBe("light");
  expect(html).toHaveAttribute("data-corners", "square");
  window.localStorage.removeItem(settingsKey);
  frame.remove();
});
