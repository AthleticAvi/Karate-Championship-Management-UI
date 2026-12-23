import { describe, expect, it } from "vitest";
import { defaultSettings, readSettings, type Settings } from "./settings.ts";

const changed: Settings = {
  nearEndMs: 30_000,
  leftSide: "AKA",
  language: "en",
  digits: "easternArabic",
  theme: "light",
  displayTheme: "dark",
  corners: "square",
};

describe("readSettings", () => {
  it("returns every stored field that is valid", () => {
    expect(readSettings(changed)).toEqual(changed);
  });

  it.each([undefined, null, "en", 5, [], {}])(
    "takes the defaults for %j",
    (stored) => {
      expect(readSettings(stored)).toEqual(defaultSettings);
    },
  );

  it.each([
    ["nearEndMs", "30000"],
    ["nearEndMs", 0],
    ["nearEndMs", -1000],
    ["nearEndMs", 1500],
    ["nearEndMs", 601_000],
    ["nearEndMs", Number.NaN],
    ["leftSide", "RED"],
    ["language", "fr"],
    ["digits", null],
    ["theme", "sepia"],
    ["displayTheme", "sepia"],
    ["corners", true],
  ] as const)(
    "takes the default for a bad %s of %j and keeps the other fields",
    (field, value) => {
      expect(readSettings({ ...changed, [field]: value })).toEqual({
        ...changed,
        [field]: defaultSettings[field],
      });
    },
  );

  it("reads settings stored before there were themes and corners", () => {
    const { nearEndMs, leftSide, language, digits } = changed;
    const older = { nearEndMs, leftSide, language, digits };

    expect(readSettings(older)).toEqual({
      ...older,
      theme: "refined",
      displayTheme: "refined",
      corners: "rounded",
    });
  });

  it("takes a dark stored before the display had a theme for the default it was", () => {
    expect(readSettings({ ...changed, theme: "dark" }).theme).toBe("dark");
    expect(readSettings({ theme: "dark" }).theme).toBe("refined");
    // Light was never the default, so someone chose it.
    expect(readSettings({ theme: "light" }).theme).toBe("light");
  });

  it.each([1000, 600_000])("keeps a near-end warning of %i ms", (nearEndMs) => {
    expect(readSettings({ nearEndMs }).nearEndMs).toBe(nearEndMs);
  });

  it("drops a field that is not a setting", () => {
    expect(readSettings({ ...changed, sound: true })).toEqual(changed);
  });
});
