import type { Settings, Theme } from "../business/settings.ts";
import { formatNumber } from "../screens/shared/digits.ts";

type ThemeFontsOptions = {
  /** What a name of theme.css comes to under a theme. */
  readonly valueOf: (theme: Theme, name: string) => string;
  readonly fonts: Pick<FontFaceSet, "load">;
  /** A text in the wrong font is better than none, so a font that is not there by then is not waited for. */
  readonly limitMs?: number;
};

// A letter of each script, for the browser loads only the files a text needs.
const letters = "aا";

/**
 * Loads the fonts these themes write in, and is done when they can be drawn with: a text shown before
 * that is drawn in another font first, then jumps. Never rejects, and never waits past the limit.
 */
export async function loadThemeFonts(
  themes: readonly Theme[],
  digits: Settings["digits"],
  { valueOf, fonts, limitMs = 1000 }: ThemeFontsOptions,
): Promise<void> {
  const loads = themes.flatMap((theme) =>
    [
      ["--font-arabic", letters],
      ["--font-latin", letters],
      ["--font-digits", `${formatNumber(10, digits)}:`],
    ].map(([name = "", text]) =>
      fonts.load(`1em ${valueOf(theme, name)}`, text),
    ),
  );
  await Promise.race([
    Promise.allSettled(loads),
    new Promise((resolve) => setTimeout(resolve, limitMs)),
  ]);
}
