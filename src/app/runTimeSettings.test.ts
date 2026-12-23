import { describe, expect, it, vi } from "vitest";
import { defaultSettings } from "../business/settings.ts";
import { startI18n } from "./i18n.ts";
import {
  createRunTimeSettings,
  followSettingsLanguage,
  followSettingsLook,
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

  it("applies another window's write once it is prepared, and always the latest", async () => {
    const storage = fakeStorage();
    const ready: (() => void)[] = [];
    const prepare = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          ready.push(resolve);
        }),
    );
    const settings = createRunTimeSettings(storage, prepare);

    storage.writeFromAnotherWindow({ displayTheme: "dark" });
    storage.writeFromAnotherWindow({ displayTheme: "light" });
    expect(prepare).toHaveBeenLastCalledWith({
      ...defaultSettings,
      displayTheme: "light",
    });
    expect(settings.getSnapshot()).toEqual(defaultSettings);

    ready[1]?.();
    await vi.waitFor(() => {
      expect(settings.getSnapshot().displayTheme).toBe("light");
    });
    ready[0]?.();
    await Promise.resolve();
    expect(settings.getSnapshot().displayTheme).toBe("light");
  });

  it("adds a change to a write that is still being prepared, and takes none of it back", () => {
    const storage = fakeStorage();
    const settings = createRunTimeSettings(
      storage,
      () => new Promise(() => undefined),
    );

    storage.writeFromAnotherWindow({ displayTheme: "dark" });
    settings.change({ corners: "square" });

    expect(storage.load()).toEqual({
      ...defaultSettings,
      displayTheme: "dark",
      corners: "square",
    });
  });
});

describe("followSettingsLook", () => {
  function fakeRoot() {
    const attributes = new Map<string, string>();
    return {
      setAttribute: (name: string, value: string) => {
        attributes.set(name, value);
      },
      look: () => [
        attributes.get("data-theme"),
        attributes.get("data-corners"),
      ],
    };
  }

  it("starts refined and rounded when nothing is stored", () => {
    const root = fakeRoot();

    followSettingsLook(createRunTimeSettings(fakeStorage()), "control", root);

    expect(root.look()).toEqual(["refined", "rounded"]);
  });

  it("starts with what is stored, and follows each choice until stopped", () => {
    const storage = fakeStorage({ theme: "light", corners: "square" });
    const settings = createRunTimeSettings(storage);
    const root = fakeRoot();

    const stop = followSettingsLook(settings, "control", root);
    expect(root.look()).toEqual(["light", "square"]);
    settings.change({ theme: "dark", displayTheme: "light" });
    expect(root.look()).toEqual(["dark", "square"]);
    storage.writeFromAnotherWindow({ theme: "light" });
    expect(root.look()).toEqual(["light", "rounded"]);
    stop();
    settings.change({ theme: "dark" });

    expect(root.look()).toEqual(["light", "rounded"]);
  });

  it("gives the display its own theme, and the corners chosen", () => {
    const settings = createRunTimeSettings(fakeStorage({ theme: "light" }));
    const root = fakeRoot();

    followSettingsLook(settings, "display", root);
    settings.change({ corners: "square" });
    expect(root.look()).toEqual(["refined", "square"]);
    settings.change({ displayTheme: "dark" });

    expect(root.look()).toEqual(["dark", "square"]);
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
