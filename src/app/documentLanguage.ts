import type { i18n } from "i18next";

/** Where `lang` and `dir` are written: the document's root element in the page. */
export type LanguageTarget = Pick<Element, "setAttribute">;

/**
 * Sets `lang` and `dir` from the active language now, and again on every language change, for
 * the life of the page. Neither i18next nor react-i18next sets them; `dir` comes from i18next.
 */
export function followLanguage(instance: i18n, target: LanguageTarget): void {
  function apply(): void {
    target.setAttribute("lang", instance.language);
    target.setAttribute("dir", instance.dir(instance.language));
  }
  // The docs say languageChanged fires when changeLanguage is called, not whether init fires it.
  apply();
  instance.on("languageChanged", apply);
}
