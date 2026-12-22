import type { i18n } from "i18next";
import {
  displayTheme,
  readSettings,
  type Settings,
} from "../business/settings.ts";
import { createStore, type ReadableStore } from "../data/store.ts";
import type { StoredSettings } from "../gateways/storedSettings.ts";

export type SettingsStore = ReadableStore<Settings> & {
  /** Applies here at once, then stores it for the other window and the next start. */
  readonly change: (change: Partial<Settings>) => void;
  /** Stops following the other windows. */
  readonly close: () => void;
};

/** The run-time settings, wired: read from storage now, and again when another window writes. */
export function createRunTimeSettings({
  load,
  save,
  listen,
}: StoredSettings): SettingsStore {
  const { subscribe, getSnapshot, set } = createStore(readSettings(load()));
  return {
    subscribe,
    getSnapshot,
    change: (change) => {
      const next = { ...getSnapshot(), ...change };
      set(next);
      save(next);
    },
    close: listen(() => {
      set(readSettings(load()));
    }),
  };
}

/**
 * Has the page's look follow the settings, now and on each later choice: the attributes that
 * src/app/themes/ and corners.css read. The display takes the corners only. `target` is the
 * document's root element.
 */
export function followSettingsLook(
  { subscribe, getSnapshot }: ReadableStore<Settings>,
  shown: "control" | "display",
  target: Pick<Element, "setAttribute">,
): () => void {
  function apply(): void {
    const { theme, corners } = getSnapshot();
    target.setAttribute(
      "data-theme",
      shown === "display" ? displayTheme : theme,
    );
    target.setAttribute("data-corners", corners);
  }
  apply();
  return subscribe(apply);
}

/** Has the translations follow the language setting, whichever window chose it. */
export function followSettingsLanguage(
  { subscribe, getSnapshot }: ReadableStore<Settings>,
  translations: Pick<i18n, "language" | "changeLanguage">,
): () => void {
  function apply(): void {
    const { language } = getSnapshot();
    if (translations.language !== language) {
      // Bundled texts: nothing to load, so nothing to wait for or to fail.
      void translations.changeLanguage(language);
    }
  }
  apply();
  return subscribe(apply);
}
