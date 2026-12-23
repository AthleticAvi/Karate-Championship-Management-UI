import { isSamePress, type Press } from "./boutAction.ts";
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

type Binding = {
  /** The letter on the key, as a Western layout prints it. */
  readonly key: string;
  readonly press: Press;
  readonly isShifted?: true;
};

type SideKeys = {
  readonly senshu: string;
  readonly scores: readonly (readonly [string, Score["level"]])[];
  readonly penalty: string;
};

// The keys belong to a side of the screen, not to a color: the left hand works the left half.
const leftKeys: SideKeys = {
  senshu: "Q",
  scores: [
    ["A", "YUKO"],
    ["S", "WAZA_ARI"],
    ["D", "IPPON"],
  ],
  penalty: "Z",
};
const rightKeys: SideKeys = {
  senshu: "P",
  scores: [
    ["J", "YUKO"],
    ["K", "WAZA_ARI"],
    ["L", "IPPON"],
  ],
  penalty: "M",
};

function sideBindings(side: SideName, keys: SideKeys): readonly Binding[] {
  return [
    { key: keys.senshu, press: { kind: "senshu", side } },
    ...keys.scores.map(([key, level]) => ({
      key,
      press: { kind: "score", side, level } as const,
    })),
    { key: keys.penalty, press: { kind: "nextPenalty", side } },
    {
      key: keys.penalty,
      press: { kind: "previousPenalty", side },
      isShifted: true,
    },
  ];
}

function bindings(leftSide: SideName): readonly Binding[] {
  return [
    ...sideBindings(leftSide, leftKeys),
    ...sideBindings(leftSide === "AO" ? "AKA" : "AO", rightKeys),
  ];
}

/**
 * What the keys do. Shift changes the penalty keys only, so a held Shift loses no other press. Nor
 * does a Ctrl still down from an undo lose a stop.
 */
export function pressOf(
  { code, shiftKey, ctrlKey, altKey, metaKey }: Keystroke,
  leftSide: SideName,
): Press | undefined {
  if (altKey || metaKey) {
    return undefined;
  }
  if (code === "Space") {
    return { kind: "clock" };
  }
  if (ctrlKey) {
    return code === "KeyZ" && !shiftKey ? { kind: "undo" } : undefined;
  }
  const ofKey = bindings(leftSide).filter(({ key }) => code === `Key${key}`);
  return (
    ofKey.find(({ isShifted = false }) => isShifted === shiftKey) ?? ofKey[0]
  )?.press;
}

/** The key caps drawn on the press's button; none for a press no key makes. */
export function keysOf(press: Press, leftSide: SideName): readonly string[] {
  switch (press.kind) {
    case "clock":
      return ["Space"];
    case "undo":
      return press.side === undefined ? ["Ctrl", "Z"] : [];
    case "addTime":
      return [];
    case "score":
    case "nextPenalty":
    case "previousPenalty":
    case "senshu":
    case "cancel": {
      const binding = bindings(leftSide).find((each) =>
        isSamePress(each.press, press),
      );
      if (binding === undefined) {
        return [];
      }
      return binding.isShifted === true
        ? ["Shift", binding.key]
        : [binding.key];
    }
  }
}
