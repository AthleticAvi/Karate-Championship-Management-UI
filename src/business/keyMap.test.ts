import { expect, test } from "vitest";
import type { Press } from "./boutAction.ts";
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
  expect(pressOf(stroke(code))).toEqual(press);
});

test("pressOf_shift_goesBackAPenaltyAndChangesNoOtherKey", () => {
  const shifted = (code: string) => pressOf(stroke(code, { shiftKey: true }));

  expect(shifted("KeyZ")).toEqual({ kind: "previousPenalty", side: "AO" });
  expect(shifted("KeyM")).toEqual({ kind: "previousPenalty", side: "AKA" });
  expect(shifted("KeyA")).toEqual(pressOf(stroke("KeyA")));
  expect(shifted("Space")).toEqual({ kind: "clock" });
});

test("pressOf_ctrlHeld_undoesOrWorksTheClockAndNoOtherShortcutActs", () => {
  expect(pressOf(stroke("KeyZ", { ctrlKey: true }))).toEqual({ kind: "undo" });
  // Rolled over from an undo, with Ctrl still down: the clock must stop all the same.
  expect(pressOf(stroke("Space", { ctrlKey: true }))).toEqual({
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
    expect(pressOf(other)).toBeUndefined();
  });
});

test("keysOf_everyPress_namesTheKeyThatMakesIt", () => {
  expect(keysOf({ kind: "clock" })).toEqual(["Space"]);
  expect(keysOf({ kind: "undo" })).toEqual(["Ctrl", "Z"]);
  expect(keysOf({ kind: "score", side: "AKA", level: "WAZA_ARI" })).toEqual([
    "K",
  ]);
  expect(keysOf({ kind: "previousPenalty", side: "AKA" })).toEqual([
    "Shift",
    "M",
  ]);
  expect(keysOf({ kind: "cancel", entryId: "entry-1" })).toEqual([]);
  // The keys undo the newest of the bout, not of one side.
  expect(keysOf({ kind: "undo", side: "AKA" })).toEqual([]);
  expect(keysOf({ kind: "addTime", amountMs: 10_000 })).toEqual([]);
});
