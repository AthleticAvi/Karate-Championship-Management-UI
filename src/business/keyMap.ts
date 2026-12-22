import type { Press } from "./boutAction.ts";
import type { Score, SideName } from "./game.ts";

// The keyboard map of the scoring view, decided in [design] of README.md. By physical key, so an
// Arabic layout does not break it: https://developer.mozilla.org/docs/Web/API/KeyboardEvent/code

/** The part of a KeyboardEvent the map reads. */
export type Keystroke = Pick<
  KeyboardEvent,
  "code" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey"
>;

export const scoreLevels = [
  "YUKO",
  "WAZA_ARI",
  "IPPON",
] as const satisfies readonly Score["level"][];

type SideKeys = {
  readonly scores: Readonly<Record<Score["level"], string>>;
  readonly penalty: string;
  readonly senshu: string;
};

const sideKeys: Readonly<Record<SideName, SideKeys>> = {
  AO: {
    scores: { YUKO: "A", WAZA_ARI: "S", IPPON: "D" },
    penalty: "Z",
    senshu: "Q",
  },
  AKA: {
    scores: { YUKO: "J", WAZA_ARI: "K", IPPON: "L" },
    penalty: "M",
    senshu: "P",
  },
};

/** What the keys do. Shift changes the penalty keys only, so a held Shift loses no other press. */
export function pressOf({
  code,
  shiftKey,
  ctrlKey,
  altKey,
  metaKey,
}: Keystroke): Press | undefined {
  if (altKey || metaKey) {
    return undefined;
  }
  if (ctrlKey) {
    return code === "KeyZ" && !shiftKey ? { kind: "undo" } : undefined;
  }
  if (code === "Space") {
    return { kind: "clock" };
  }
  return (["AO", "AKA"] as const)
    .map((side) => sidePress(side, code, shiftKey))
    .find((press) => press !== undefined);
}

/** The key caps drawn on the press's button; none for a press no key makes. */
export function keysOf(press: Press): readonly string[] {
  switch (press.kind) {
    case "clock":
      return ["Space"];
    case "undo":
      return ["Ctrl", "Z"];
    case "score":
      return [sideKeys[press.side].scores[press.level]];
    case "nextPenalty":
      return [sideKeys[press.side].penalty];
    case "previousPenalty":
      return ["Shift", sideKeys[press.side].penalty];
    case "senshu":
      return [sideKeys[press.side].senshu];
    case "cancel":
      return [];
  }
}

function sidePress(
  side: SideName,
  code: string,
  isShifted: boolean,
): Press | undefined {
  const { scores, penalty, senshu } = sideKeys[side];
  const level = scoreLevels.find((each) => code === `Key${scores[each]}`);
  if (level !== undefined) {
    return { kind: "score", side, level };
  }
  if (code === `Key${penalty}`) {
    return { kind: isShifted ? "previousPenalty" : "nextPenalty", side };
  }
  return code === `Key${senshu}` ? { kind: "senshu", side } : undefined;
}
