import type { Game, Result, Side, SideName } from "./game.ts";

// What the scoreboard says about a game, beyond the numbers it shows as they are.

/** The word that goes with the clock; none while the bout runs or has not started. */
export type BoutState =
  | { readonly kind: "paused" | "timeUp" | "voided" }
  | {
      readonly kind: "ended";
      readonly reason: Result["reason"];
      /** A medal bout still has its winner then, by the points at that moment. */
      readonly isBothDisqualified: boolean;
    };

export type Standing = "level" | "won" | "lost";

export type PenaltyStep = { readonly isGiven: boolean } & (
  | { readonly mark: "chui"; readonly number: number }
  | { readonly mark: "hansokuChui" | "hansoku" }
);

/**
 * The result, once approved: until then the officials can still change it, so nobody is announced
 * as the winner.
 */
function announcedResult(game: Game): Result | undefined {
  return game.status === "APPROVED" ? game.result : undefined;
}

export function boutState(game: Game): BoutState | undefined {
  const result = announcedResult(game);
  if (result !== undefined) {
    return {
      kind: "ended",
      reason: result.reason,
      isBothDisqualified: result.isBothDisqualified,
    };
  }
  if (game.status === "VOIDED") {
    return { kind: "voided" };
  }
  if (game.status === "TIME_UP") {
    return { kind: "timeUp" };
  }
  // The answer's own clock: one that ran out here still reads as running until the next answer.
  return game.status === "FIGHTING" && !game.mainClock.isRunning
    ? { kind: "paused" }
    : undefined;
}

/** A draw leaves both level. With no result, nobody won: both were disqualified. */
export function standing(game: Game, side: SideName): Standing {
  const result = announcedResult(game);
  if (result === undefined || result.outcome === "DRAW") {
    return "level";
  }
  return result.winner === side ? "won" : "lost";
}

/**
 * What put a side out, once the result is approved. The winner of a medal bout is not told so: that
 * both were disqualified stands with the reason.
 */
export function whyOut(
  game: Game,
  side: SideName,
): "disqualified" | "withdrawn" | undefined {
  const result = announcedResult(game);
  if (result === undefined || result.winner === side) {
    return undefined;
  }
  if (result.isBothDisqualified) {
    return "disqualified";
  }
  switch (result.reason) {
    case "HANSOKU":
    case "SHIKKAKU":
    case "DOUBLE_DISQUALIFICATION":
      return "disqualified";
    case "KIKEN":
      return "withdrawn";
    case "LEAD":
    case "POINTS":
    case "SENSHU":
    case "IPPON":
    case "WAZA_ARI":
    case "HANTEI":
    case "HIKIWAKE":
      return undefined;
  }
}

/**
 * The penalty ladder: one step per CHUI the settings allow, then HANSOKU CHUI and HANSOKU. A
 * level can be given without the ones below it, so each step reads its own count.
 */
export function penaltySteps(
  side: Side,
  chuiLimit: number,
): readonly PenaltyStep[] {
  const chuis = [...Array(chuiLimit).keys()].map((index) => ({
    mark: "chui" as const,
    number: index + 1,
    isGiven: side.chuiCount > index,
  }));
  return [
    ...chuis,
    { mark: "hansokuChui", isGiven: side.hansokuChuiCount > 0 },
    { mark: "hansoku", isGiven: side.hansokuCount > 0 },
  ];
}
