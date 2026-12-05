import { describe, expect, it } from "vitest";
import { followLanguage, type LanguageTarget } from "./documentLanguage.ts";
import { startI18n } from "./i18n.ts";

function fakeRoot(): {
  readonly target: LanguageTarget;
  readonly attributes: Map<string, string>;
} {
  const attributes = new Map<string, string>();
  return {
    target: {
      setAttribute: (name, value) => {
        attributes.set(name, value);
      },
    },
    attributes,
  };
}

describe("followLanguage", () => {
  it("starts in Arabic, right to left", async () => {
    const root = fakeRoot();

    followLanguage(await startI18n(), root.target);

    expect(Object.fromEntries(root.attributes)).toEqual({
      lang: "ar",
      dir: "rtl",
    });
  });

  it("switches to English, left to right", async () => {
    const i18n = await startI18n();
    const root = fakeRoot();
    followLanguage(i18n, root.target);

    await i18n.changeLanguage("en");

    expect(Object.fromEntries(root.attributes)).toEqual({
      lang: "en",
      dir: "ltr",
    });
  });

  it("switches back to Arabic, right to left", async () => {
    const i18n = await startI18n();
    const root = fakeRoot();
    followLanguage(i18n, root.target);
    await i18n.changeLanguage("en");

    await i18n.changeLanguage("ar");

    expect(Object.fromEntries(root.attributes)).toEqual({
      lang: "ar",
      dir: "rtl",
    });
  });

  it("falls back to Arabic for a language the app does not offer", async () => {
    const i18n = await startI18n();
    const root = fakeRoot();
    followLanguage(i18n, root.target);
    await i18n.changeLanguage("en");

    await i18n.changeLanguage("fr");

    expect(Object.fromEntries(root.attributes)).toEqual({
      lang: "ar",
      dir: "rtl",
    });
  });
});
