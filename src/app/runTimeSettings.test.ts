import { describe, expect, it, vi } from "vitest";
import { defaultSettings } from "../business/settings.ts";
import { startI18n } from "./i18n.ts";
import {
  createRunTimeSettings,
  followSettingsLanguage,
} from "./runTimeSettings.ts";

function fakeStorage(initial?: unknown) {
  let value = initial;
  let tell: (() => void) | undefined;
  const save = vi.fn((next: unknown) => {
    value = next;
  });
  return {
    load: () => value,
    save,
    listen: (changed: () => void) => {
      tell = changed;
      return () => {
        tell = undefined;
      };
    },
    writeFromAnotherWindow: (next: unknown) => {
      value = next;
      tell?.();
    },
  };
}

describe("createRunTimeSettings", () => {
  it("starts with the defaults when nothing is stored", () => {
    const settings = createRunTimeSettings(fakeStorage());

    expect(settings.getSnapshot()).toEqual(defaultSettings);
  });

  it("starts with what is stored, so a choice survives a reload", () => {
    const settings = createRunTimeSettings(fakeStorage({ language: "en" }));

    expect(settings.getSnapshot().language).toBe("en");
  });

  it("applies a change and stores it whole", () => {
    const storage = fakeStorage();
    const settings = createRunTimeSettings(storage);
    const listener = vi.fn();
    settings.subscribe(listener);

    settings.change({ leftSide: "AKA" });

    const next = { ...defaultSettings, leftSide: "AKA" };
    expect(settings.getSnapshot()).toEqual(next);
    expect(storage.save).toHaveBeenCalledExactlyOnceWith(next);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("follows another window's write until closed, checking it", () => {
    const storage = fakeStorage();
    const settings = createRunTimeSettings(storage);

    storage.writeFromAnotherWindow({ digits: "easternArabic", language: 7 });
    expect(settings.getSnapshot()).toEqual({
      ...defaultSettings,
      digits: "easternArabic",
    });
    settings.close();
    storage.writeFromAnotherWindow({ digits: "western" });

    expect(settings.getSnapshot().digits).toBe("easternArabic");
  });
});

describe("followSettingsLanguage", () => {
  it("changes the language now and on each later choice", async () => {
    const settings = createRunTimeSettings(fakeStorage({ language: "en" }));
    const translations = await startI18n();

    followSettingsLanguage(settings, translations);
    expect(translations.language).toBe("en");
    settings.change({ language: "ar" });

    expect(translations.language).toBe("ar");
  });

  it("leaves the translations alone when another setting changes", async () => {
    const settings = createRunTimeSettings(fakeStorage());
    const translations = await startI18n();
    const changeLanguage = vi.spyOn(translations, "changeLanguage");

    const stop = followSettingsLanguage(settings, translations);
    settings.change({ leftSide: "AKA" });
    stop();
    settings.change({ language: "en" });

    expect(changeLanguage).not.toHaveBeenCalled();
  });
});
