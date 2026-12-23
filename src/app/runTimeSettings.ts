import type { i18n } from "i18next";
import { readSettings, type Settings } from "../business/settings.ts";
import { createStore, type ReadableStore } from "../data/store.ts";
import type { StoredSettings } from "../gateways/storedSettings.ts";

export type SettingsStore = ReadableStore<Settings> & {
  /** Applies here at once, then stores it for the other window and the next start. */
  readonly change: (change: Partial<Settings>) => void;
  /** Stops following the other windows. */
  readonly close: () => void;
};

/**
 * The run-time settings, wired: read from storage now, and again when another window writes. What it
 * wrote applies once `prepare` is done with it, such as loading a font it needs.
 */
export function createRunTimeSettings(
  { load, save, listen }: StoredSettings,
  prepare?: (settings: Settings) => Promise<unknown>,
): SettingsStore {
  // What is stored, also while a write of another window waits to be shown: a change made here is
  // added to it, or saving it would take that write back.
  let latest = readSettings(load());
  const { subscribe, getSnapshot, set } = createStore(latest);
  return {
    subscribe,
    getSnapshot,
    change: (change) => {
      latest = { ...latest, ...change };
      set(latest);
      save(latest);
    },
    close: listen(() => {
      latest = readSettings(load());
      if (prepare === undefined) {
        set(latest);
      } else {
        // The latest by then: a later write may have been ready first.
        void prepare(latest).then(() => {
          set(latest);
        });
      }
    }),
  };
}

/**
 * Has the page's look follow the settings, now and on each later choice: the attributes that
 * src/app/themes/ and corners.css read. Each window takes its own theme. `target` is the
 * document's root element.
 */
export function followSettingsLook(
  { subscribe, getSnapshot }: ReadableStore<Settings>,
  shown: "control" | "display",
  target: Pick<Element, "setAttribute">,
): () => void {
  function apply(): void {
    const { theme, displayTheme, corners } = getSnapshot();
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
