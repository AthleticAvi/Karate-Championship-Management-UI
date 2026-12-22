import { createInstance, type i18n } from "i18next";
import { initReactI18next } from "react-i18next";
import {
  defaultSettings,
  languages,
  type Settings,
} from "../business/settings.ts";
import { ar } from "./locales/ar.ts";
import { en } from "./locales/en.ts";

// Bundled with the build, so the app works offline: no backend loads them, no detector picks one.
const resources = {
  ar: { translation: ar },
  en: { translation: en },
} as const;

const defaultNS = "translation";

// Typed keys: https://www.i18next.com/overview/typescript. A key Arabic, the source language,
// does not hold fails tsc. Kept in this checked .ts module, not a .d.ts, which skipLibCheck skips:
// a broken import there is not reported, and every t() call fails with TS2589 instead.
declare module "i18next" {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- only an interface merges into the library's declaration.
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS;
    resources: (typeof resources)["ar"];
  }
}

/**
 * Starts the translations in the language given, or the default, Arabic, the go-live language.
 * initReactI18next makes this instance the one react-i18next's hooks use, module-wide: the last
 * one started wins. Render after the promise resolves, or useTranslation suspends.
 */
export async function startI18n(
  language: Settings["language"] = defaultSettings.language,
): Promise<i18n> {
  const instance = createInstance({
    resources,
    defaultNS,
    lng: language,
    // A text missing in English shows the Arabic one. i18next 27 defaults to no fallback.
    fallbackLng: "ar",
    supportedLngs: [...languages],
    // React escapes what it renders.
    interpolation: { escapeValue: false },
  }).use(initReactI18next);
  await instance.init();
  return instance;
}
