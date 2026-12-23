import { describe, expect, it, onTestFinished, vi } from "vitest";
import type { Settings } from "../business/settings.ts";
import { createStoredSettings, settingsKey } from "./storedSettings.ts";

const settings: Settings = {
  nearEndMs: 30_000,
  leftSide: "AKA",
  language: "en",
  digits: "easternArabic",
  theme: "light",
  displayTheme: "dark",
  corners: "square",
};

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
}

function storageEvent(key: string | null) {
  return Object.assign(new Event("storage"), { key });
}

describe("createStoredSettings", () => {
  it("loads what it saved, under the settings key", () => {
    const storage = memoryStorage();
    const stored = createStoredSettings({ storage, events: new EventTarget() });

    stored.save(settings);

    expect(stored.load()).toEqual(settings);
    expect(storage.getItem(settingsKey)).not.toBeNull();
  });

  it.each([
    ["nothing stored", {}],
    ["a value that is not JSON", { [settingsKey]: "{" }],
  ])("loads undefined with %s", (label, items) => {
    const stored = createStoredSettings({
      storage: memoryStorage(items),
      events: new EventTarget(),
    });

    expect(stored.load(), label).toBeUndefined();
  });

  it("loads undefined when storage is refused", () => {
    const stored = createStoredSettings({
      storage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => undefined,
      },
      events: new EventTarget(),
    });

    expect(stored.load()).toBeUndefined();
  });

  it("starts, and loads undefined, when the browser blocks storage itself", () => {
    vi.stubGlobal("window", {
      get localStorage(): never {
        throw new Error("SecurityError");
      },
    });
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });

    const stored = createStoredSettings({ events: new EventTarget() });

    expect(stored.load()).toBeUndefined();
  });

  it("tells a change to its key and a clear, until stopped", () => {
    const events = new EventTarget();
    const stored = createStoredSettings({ storage: memoryStorage(), events });
    const changed = vi.fn();
    const stop = stored.listen(changed);

    events.dispatchEvent(storageEvent("another.key"));
    expect(changed).not.toHaveBeenCalled();
    events.dispatchEvent(storageEvent(settingsKey));
    events.dispatchEvent(storageEvent(null));
    stop();
    events.dispatchEvent(storageEvent(settingsKey));

    expect(changed).toHaveBeenCalledTimes(2);
  });
});
