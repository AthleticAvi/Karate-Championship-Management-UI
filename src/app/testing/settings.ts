import {
  createRunTimeSettings,
  type SettingsStore,
} from "../runTimeSettings.ts";

/** Settings at their defaults, kept in memory only: a test's choices reach no other test. */
export function unstoredSettings(): SettingsStore {
  return createRunTimeSettings({
    load: () => undefined,
    save: () => undefined,
    listen: () => () => undefined,
  });
}
