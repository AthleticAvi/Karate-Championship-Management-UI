import type { Game, Result, SideName } from "./game.ts";

// How a bout is ended: who won and why, as the officials say it. The backend suggests a result
// once its rules point to one.

export type EndingOutcome = SideName | "DRAW" | "NONE";

export type EndingChoice = {
  readonly outcome: EndingOutcome | undefined;
  readonly reason: Result["reason"] | undefined;
};

/** Where the choice starts: the suggestion, which leaves the winner open for the judges' decision. */
export function firstChoice({ suggestedResult }: Game): EndingChoice {
  if (suggestedResult === undefined) {
    return { outcome: undefined, reason: undefined };
  }
  const { outcome, winner, reason } = suggestedResult;
  switch (outcome) {
    case "WIN":
      return { outcome: winner, reason };
    case "DRAW":
      return { outcome: "DRAW", reason };
    case "NO_RESULT":
      return { outcome: "NONE", reason };
  }
}

/** Only a round robin may end level: elimination goes to the judges' decision. */
export function outcomesOf(
  game: Game,
  sides: readonly SideName[],
): readonly EndingOutcome[] {
  return game.format === "ROUND_ROBIN"
    ? [...sides, "DRAW", "NONE"]
    : [...sides, "NONE"];
}

/** The reasons an outcome can have. Before the start, only what keeps an athlete off the mat. */
export function reasonsOf(
  { status }: Game,
  outcome: EndingOutcome | undefined,
): readonly Result["reason"][] {
  switch (outcome) {
    case undefined:
      return [];
    case "DRAW":
      return ["HIKIWAKE"];
    case "NONE":
      return ["DOUBLE_DISQUALIFICATION"];
    case "AKA":
    case "AO":
      return status === "NOT_STARTED"
        ? ["KIKEN", "SHIKKAKU"]
        : [
            "POINTS",
            "LEAD",
            "SENSHU",
            "HANTEI",
            "KIKEN",
            "HANSOKU",
            "SHIKKAKU",
            "IPPON",
            "WAZA_ARI",
          ];
  }
}

/** The choice with another outcome: its reason stays only where the suggestion still backs it. */
export function withOutcome(game: Game, outcome: EndingOutcome): EndingChoice {
  const first = firstChoice(game);
  const reasons = reasonsOf(game, outcome);
  const isBacked =
    first.outcome === outcome ||
    // The winner was left open.
    (first.outcome === undefined &&
      first.reason !== undefined &&
      reasons.includes(first.reason));
  if (isBacked) {
    return { outcome, reason: first.reason };
  }
  return { outcome, reason: reasons.length === 1 ? reasons[0] : undefined };
}

/** The result to record, or undefined while something is still to be chosen. */
export function resultOf(
  { suggestedResult }: Game,
  { outcome, reason }: EndingChoice,
): Result | undefined {
  if (outcome === undefined || reason === undefined) {
    return undefined;
  }
  switch (outcome) {
    case "DRAW":
      return {
        outcome: "DRAW",
        winner: undefined,
        reason,
        isBothDisqualified: false,
      };
    case "NONE":
      return {
        outcome: "NO_RESULT",
        winner: undefined,
        reason,
        isBothDisqualified: true,
      };
    case "AKA":
    case "AO":
      return {
        outcome: "WIN",
        winner: outcome,
        reason,
        // A medal bout has a winner even when both were disqualified.
        isBothDisqualified:
          suggestedResult?.isBothDisqualified === true &&
          suggestedResult.reason === reason,
      };
  }
}
