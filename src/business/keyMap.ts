import { isSamePress, type Press } from "./boutAction.ts";
import type { Score } from "./game.ts";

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

const letters: readonly Binding[] = [
  { key: "Q", press: { kind: "senshu", side: "AO" } },
  { key: "A", press: { kind: "score", side: "AO", level: "YUKO" } },
  { key: "S", press: { kind: "score", side: "AO", level: "WAZA_ARI" } },
  { key: "D", press: { kind: "score", side: "AO", level: "IPPON" } },
  { key: "Z", press: { kind: "nextPenalty", side: "AO" } },
  { key: "Z", press: { kind: "previousPenalty", side: "AO" }, isShifted: true },
  { key: "P", press: { kind: "senshu", side: "AKA" } },
  { key: "J", press: { kind: "score", side: "AKA", level: "YUKO" } },
  { key: "K", press: { kind: "score", side: "AKA", level: "WAZA_ARI" } },
  { key: "L", press: { kind: "score", side: "AKA", level: "IPPON" } },
  { key: "M", press: { kind: "nextPenalty", side: "AKA" } },
  {
    key: "M",
    press: { kind: "previousPenalty", side: "AKA" },
    isShifted: true,
  },
];

/**
 * What the keys do. Shift changes the penalty keys only, so a held Shift loses no other press. Nor
 * does a Ctrl still down from an undo lose a stop.
 */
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
  if (code === "Space") {
    return { kind: "clock" };
  }
  if (ctrlKey) {
    return code === "KeyZ" && !shiftKey ? { kind: "undo" } : undefined;
  }
  const ofKey = letters.filter(({ key }) => code === `Key${key}`);
  return (
    ofKey.find(({ isShifted = false }) => isShifted === shiftKey) ?? ofKey[0]
  )?.press;
}

/** The key caps drawn on the press's button; none for a press no key makes. */
export function keysOf(press: Press): readonly string[] {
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
      const binding = letters.find((each) => isSamePress(each.press, press));
      if (binding === undefined) {
        return [];
      }
      return binding.isShifted === true
        ? ["Shift", binding.key]
        : [binding.key];
    }
  }
}
