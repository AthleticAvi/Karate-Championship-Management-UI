import { expect, test } from "vitest";
import type { Press } from "./boutAction.ts";
import type { SideName } from "./game.ts";
import { keysOf, pressOf, type Keystroke } from "./keyMap.ts";

function stroke(code: string, held: Partial<Keystroke> = {}): Keystroke {
  return {
    code,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...held,
  };
}

// With AO on the left; the other way round, each key makes the same press for the other side.
test.each<[string, Press]>([
  ["Space", { kind: "clock" }],
  ["KeyA", { kind: "score", side: "AO", level: "YUKO" }],
  ["KeyS", { kind: "score", side: "AO", level: "WAZA_ARI" }],
  ["KeyD", { kind: "score", side: "AO", level: "IPPON" }],
  ["KeyJ", { kind: "score", side: "AKA", level: "YUKO" }],
  ["KeyK", { kind: "score", side: "AKA", level: "WAZA_ARI" }],
  ["KeyL", { kind: "score", side: "AKA", level: "IPPON" }],
  ["KeyZ", { kind: "nextPenalty", side: "AO" }],
  ["KeyM", { kind: "nextPenalty", side: "AKA" }],
  ["KeyQ", { kind: "senshu", side: "AO" }],
  ["KeyP", { kind: "senshu", side: "AKA" }],
])("pressOf_%s_isItsPress", (code, press) => {
  expect(pressOf(stroke(code), "AO")).toEqual(press);
  expect(pressOf(stroke(code), "AKA")).toEqual(
    "side" in press
      ? { ...press, side: press.side === "AO" ? "AKA" : "AO" }
      : press,
  );
});

test("pressOf_shift_goesBackAPenaltyAndChangesNoOtherKey", () => {
  const shifted = (code: string, leftSide: SideName = "AO") =>
    pressOf(stroke(code, { shiftKey: true }), leftSide);

  expect(shifted("KeyZ")).toEqual({ kind: "previousPenalty", side: "AO" });
  expect(shifted("KeyM")).toEqual({ kind: "previousPenalty", side: "AKA" });
  expect(shifted("KeyZ", "AKA")).toEqual({
    kind: "previousPenalty",
    side: "AKA",
  });
  expect(shifted("KeyA")).toEqual(pressOf(stroke("KeyA"), "AO"));
  expect(shifted("Space")).toEqual({ kind: "clock" });
});

test("pressOf_ctrlHeld_undoesOrWorksTheClockAndNoOtherShortcutActs", () => {
  expect(pressOf(stroke("KeyZ", { ctrlKey: true }), "AO")).toEqual({
    kind: "undo",
  });
  // Rolled over from an undo, with Ctrl still down: the clock must stop all the same.
  expect(pressOf(stroke("Space", { ctrlKey: true }), "AO")).toEqual({
    kind: "clock",
  });
  [
    stroke("Space", { altKey: true }),
    stroke("KeyA", { ctrlKey: true }),
    stroke("KeyZ", { ctrlKey: true, shiftKey: true }),
    stroke("KeyA", { altKey: true }),
    stroke("KeyA", { metaKey: true }),
    stroke("F5"),
    stroke("F11"),
    stroke("Enter"),
  ].forEach((other) => {
    expect(pressOf(other, "AO")).toBeUndefined();
  });
});

test("keysOf_everyPress_namesTheKeyThatMakesIt", () => {
  expect(keysOf({ kind: "clock" }, "AO")).toEqual(["Space"]);
  expect(keysOf({ kind: "undo" }, "AO")).toEqual(["Ctrl", "Z"]);
  const wazaAri = { kind: "score", side: "AKA", level: "WAZA_ARI" } as const;
  expect(keysOf(wazaAri, "AO")).toEqual(["K"]);
  expect(keysOf(wazaAri, "AKA")).toEqual(["S"]);
  const back = { kind: "previousPenalty", side: "AKA" } as const;
  expect(keysOf(back, "AO")).toEqual(["Shift", "M"]);
  expect(keysOf(back, "AKA")).toEqual(["Shift", "Z"]);
  expect(keysOf({ kind: "cancel", entryId: "entry-1" }, "AO")).toEqual([]);
  // The keys undo the newest of the bout, not of one side.
  expect(keysOf({ kind: "undo", side: "AKA" }, "AO")).toEqual([]);
  expect(keysOf({ kind: "addTime", amountMs: 10_000 }, "AO")).toEqual([]);
});
