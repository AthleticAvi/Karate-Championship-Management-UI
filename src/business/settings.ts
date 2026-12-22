import type { SideName } from "./game.ts";

/** What the app changes at run time: the settings table in [tokens] of README.md. */
export type Settings = {
  /** The clock warns from this much time left. */
  readonly nearEndMs: number;
  /** The side on the left of the screen, to match the mat. */
  readonly leftSide: SideName;
  readonly digits: "western" | "easternArabic";
};

export const defaultSettings: Settings = {
  nearEndMs: 15_000,
  leftSide: "AO",
  digits: "western",
};
