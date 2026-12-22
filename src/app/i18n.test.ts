import { describe, expect, it } from "vitest";
import { startI18n } from "./i18n.ts";

describe("startI18n", () => {
  // The check is tsc's: npm run typecheck fails if this key ever compiles, as it would if the
  // typed keys were dropped. At runtime i18next shows a missing key as the key itself.
  it("types the keys, so a key Arabic does not hold fails tsc", async () => {
    const i18n = await startI18n();

    // @ts-expect-error -- no Arabic text has this key.
    expect(i18n.t("noSuchKey")).toBe("noSuchKey");
  });

  it("shows each language's own text, Arabic first", async () => {
    const i18n = await startI18n();

    expect(i18n.t("terms.meaning.winner")).toBe("الفائز");
    await i18n.changeLanguage("en");
    expect(i18n.t("terms.meaning.winner")).toBe("Winner");
  });

  it("starts in the language given, as a stored choice does", async () => {
    const i18n = await startI18n("en");

    expect(i18n.t("terms.meaning.winner")).toBe("Winner");
  });
});
