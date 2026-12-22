import type { SideName } from "../../business/game.ts";

/** The two sides in the order the screen shows them, from the left. */
export function sidesFromLeft(
  leftSide: SideName,
): readonly [SideName, SideName] {
  return leftSide === "AO" ? ["AO", "AKA"] : ["AKA", "AO"];
}
