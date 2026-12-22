import type { Settings } from "../business/settings.ts";

// The settings as this machine keeps them: one JSON value in localStorage, which every window of
// the same origin reads. https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage

export const settingsKey = "kumite.settings";

export type StoredSettings = {
  /** What is stored, unchecked, or `undefined` when it cannot be read. */
  readonly load: () => unknown;
  readonly save: (settings: Settings) => void;
  /** Tells each change another window makes, until the returned function stops it. */
  readonly listen: (changed: () => void) => () => void;
};

type StoredSettingsOptions = {
  /** A test that writes real storage passes its own, so test files do not meet. */
  readonly key?: string;
  readonly storage?: Pick<Storage, "getItem" | "setItem">;
  readonly events?: Pick<
    EventTarget,
    "addEventListener" | "removeEventListener"
  >;
};

export function createStoredSettings({
  key = settingsKey,
  storage,
  events = window,
}: StoredSettingsOptions = {}): StoredSettings {
  // Read at each use: with site data blocked, the property itself throws a SecurityError.
  function area() {
    return storage ?? window.localStorage;
  }
  return {
    load: () => {
      try {
        const text = area().getItem(key);
        return text === null ? undefined : (JSON.parse(text) as unknown);
      } catch {
        // Not JSON, or storage is refused: there is nothing to read, and the app still starts.
        return undefined;
      }
    },
    save: (settings) => {
      area().setItem(key, JSON.stringify(settings));
    },
    listen: (changed) => {
      // Fires in the other windows only, never in the one that wrote. A null key: all cleared.
      // https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event
      function hear(event: Event) {
        const changedKey = (event as StorageEvent).key;
        if (changedKey === key || changedKey === null) {
          changed();
        }
      }
      events.addEventListener("storage", hear);
      return () => {
        events.removeEventListener("storage", hear);
      };
    },
  };
}
