import { render } from "@testing-library/react";
import type { i18n } from "i18next";
import type { ReactNode } from "react";
import { page, type Locator } from "vitest/browser";
import { followLanguage } from "../documentLanguage.ts";
import { startI18n } from "../i18n.ts";

export type TranslatedRender = {
  /** Queries the rendered page: https://vitest.dev/guide/browser/locators */
  readonly screen: Locator;
  /** The instance the tree translates with, to change language as the user would. */
  readonly translations: i18n;
};

/**
 * Renders `ui` with the app's translations started, in Arabic, and `<html lang dir>` following
 * them, as the entry point does. The one way an integration test reaches them: a screen may not
 * import src/app/.
 */
export async function renderWithTranslations(
  ui: ReactNode,
): Promise<TranslatedRender> {
  const translations = await startI18n();
  followLanguage(translations, document.documentElement);
  const { baseElement } = render(ui);
  return { screen: page.elementLocator(baseElement), translations };
}
