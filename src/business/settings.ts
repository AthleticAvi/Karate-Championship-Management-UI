import type { SideName } from "./game.ts";

// What the app changes at run time: the settings table in [tokens] of README.md. The one place
// their options, bounds and defaults are configured. Sound is left out of the pilot.

export const languages = ["ar", "en"] as const;
export const sides = ["AO", "AKA"] as const satisfies readonly SideName[];
/** Each has its values in src/app/themes/<name>.css. The first is the default. */
export const themes = [
  "refined",
  "signage",
  "dark",
  "light",
  "mark",
  "jersey",
  "belt",
] as const;
export const cornerStyles = ["rounded", "square"] as const;
export const digitStyles = ["western", "easternArabic"] as const;

/** The near-end warning is set in whole seconds, within these. */
export const nearEndSeconds = { min: 1, max: 600 } as const;

export type Theme = (typeof themes)[number];

export type Settings = {
  /** The clock warns from this much time left. */
  readonly nearEndMs: number;
  /** The side on the left of the screen, to match the mat. */
  readonly leftSide: SideName;
  readonly language: (typeof languages)[number];
  readonly digits: (typeof digitStyles)[number];
  /** The control window's theme. */
  readonly theme: Theme;
  /**
   * What the audience sees, on the display and in the control window's preview of it. Only an Admin
   * chooses it: `mayChooseDisplayTheme`.
   */
  readonly displayTheme: Theme;
  /** Of the boxes in both windows. */
  readonly corners: (typeof cornerStyles)[number];
};

export const defaultSettings: Settings = {
  nearEndMs: 15_000,
  leftSide: "AO",
  language: "ar",
  digits: "western",
  theme: "refined",
  displayTheme: "refined",
  corners: "rounded",
};

export function isNearEndMs(value: unknown): value is number {
  if (typeof value !== "number") {
    return false;
  }
  const seconds = value / 1000;
  return (
    Number.isInteger(seconds) &&
    seconds >= nearEndSeconds.min &&
    seconds <= nearEndSeconds.max
  );
}

function oneOf<Option extends string>(
  options: readonly Option[],
  value: unknown,
  fallback: Option,
): Option {
  return options.find((option) => option === value) ?? fallback;
}

/**
 * The control window's theme as someone chose it. The settings are stored whole, so one stored before
 * the display had a theme can hold the default of that time, dark, with nobody having chosen it.
 */
function chosenTheme(
  fields: Partial<Record<keyof Settings, unknown>>,
): unknown {
  return fields.displayTheme === undefined && fields.theme === "dark"
    ? undefined
    : fields.theme;
}

/**
 * The settings a stored value holds. It is untrusted: each field is checked on its own, and one
 * that is missing or not valid takes its default without losing the others.
 */
export function readSettings(stored: unknown): Settings {
  const fields: Partial<Record<keyof Settings, unknown>> =
    typeof stored === "object" && stored !== null ? stored : {};
  return {
    nearEndMs: isNearEndMs(fields.nearEndMs)
      ? fields.nearEndMs
      : defaultSettings.nearEndMs,
    leftSide: oneOf(sides, fields.leftSide, defaultSettings.leftSide),
    language: oneOf(languages, fields.language, defaultSettings.language),
    digits: oneOf(digitStyles, fields.digits, defaultSettings.digits),
    theme: oneOf(themes, chosenTheme(fields), defaultSettings.theme),
    displayTheme: oneOf(
      themes,
      fields.displayTheme,
      defaultSettings.displayTheme,
    ),
    corners: oneOf(cornerStyles, fields.corners, defaultSettings.corners),
  };
}
