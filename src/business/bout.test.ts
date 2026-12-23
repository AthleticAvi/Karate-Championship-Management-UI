import { expect, test } from "vitest";
import {
  arrangeBouts,
  boutEnding,
  assignmentChanges,
  boutNames,
  boutOf,
  durationChoices,
  isInProgress,
  isSideSwap,
  nextRole,
  type Bout,
  type BoutAssignments,
} from "./bout.ts";
import type { GameStatus } from "./game.ts";
import { aGame } from "./gameFixture.ts";

function aBout(id: string, status: GameStatus): Bout {
  return { id, status, aka: undefined, ao: undefined, result: undefined };
}

const before: BoutAssignments = {
  akaId: "a",
  aoId: "b",
  panel: [
    { refereeId: "r1", role: "REFEREE" },
    { refereeId: "r2", role: "JUDGE" },
  ],
};

test.each([
  ["NOT_STARTED", false],
  ["FIGHTING", true],
  ["TIME_UP", true],
  ["DECIDED", true],
  ["APPROVED", false],
  ["VOIDED", false],
] as const)("isInProgress_%s_is%s", (status, isBusy) => {
  expect(isInProgress(status)).toBe(isBusy);
});

test.each([
  ["APPROVED", "WIN", "AO", { kind: "won", winner: "AO" }],
  ["APPROVED", "DRAW", undefined, { kind: "draw" }],
  ["APPROVED", "NO_RESULT", undefined, { kind: "bothDisqualified" }],
  // Voided whatever its result was, and a result not approved can still change.
  ["VOIDED", "WIN", "AO", { kind: "voided" }],
  ["DECIDED", "WIN", "AO", undefined],
] as const)("boutEnding_%s_%s_%s", (status, outcome, winner, ending) => {
  expect(boutEnding({ status, result: { outcome, winner } })).toEqual(ending);
});

test("boutEnding_approvedWithoutAResult_isUnknown", () => {
  expect(boutEnding(aBout("1", "APPROVED"))).toBeUndefined();
});

test("arrangeBouts_newestFirst_putsTheNextToFightFirst", () => {
  const { inProgress, waiting, finished } = arrangeBouts([
    aBout("5", "NOT_STARTED"),
    aBout("4", "NOT_STARTED"),
    aBout("3", "TIME_UP"),
    aBout("2", "VOIDED"),
    aBout("1", "APPROVED"),
  ]);

  expect(inProgress.map(({ id }) => id)).toEqual(["3"]);
  expect(waiting.map(({ id }) => id)).toEqual(["4", "5"]);
  expect(finished.map(({ id }) => id)).toEqual(["2", "1"]);
});

test("boutNames_anAthleteUnknown_holdsTheOther", () => {
  const ao = { id: "b", name: "سالم" };

  expect(boutNames({ ...aBout("1", "FIGHTING"), ao }).trim()).toBe("سالم");
  expect(
    boutNames({ ...aBout("1", "FIGHTING"), aka: ao, ao: undefined }).trim(),
  ).toBe("سالم");
});

test("isSideSwap_bothTradePlaces_only", () => {
  expect(isSideSwap(before, { akaId: "b", aoId: "a" })).toBe(true);
  expect(isSideSwap(before, { akaId: "b", aoId: "c" })).toBe(false);
  expect(isSideSwap(before, { akaId: "c", aoId: "a" })).toBe(false);
});

test("assignmentChanges_nothingChanged_isEmpty", () => {
  expect(assignmentChanges(before, before)).toEqual([]);
});

test("assignmentChanges_aoMovesToAka_leavesAoFirst", () => {
  expect(
    assignmentChanges(before, { ...before, akaId: "b", aoId: "c" }),
  ).toEqual([
    { kind: "athlete", side: "AO", athleteId: "c" },
    { kind: "athlete", side: "AKA", athleteId: "b" },
  ]);
});

test("assignmentChanges_akaMovesToAo_leavesAkaFirst", () => {
  expect(
    assignmentChanges(before, { ...before, akaId: "c", aoId: "a" }),
  ).toEqual([
    { kind: "athlete", side: "AKA", athleteId: "c" },
    { kind: "athlete", side: "AO", athleteId: "a" },
  ]);
});

test("assignmentChanges_panel_removesBeforeItAddsAndARoleIsBoth", () => {
  const panel = [
    { refereeId: "r3", role: "REFEREE" },
    { refereeId: "r2", role: "KANSA" },
  ] as const;

  expect(assignmentChanges(before, { ...before, panel })).toEqual([
    { kind: "panelRemove", refereeId: "r1" },
    { kind: "panelRemove", refereeId: "r2" },
    { kind: "panelAdd", seat: panel[0] },
    { kind: "panelAdd", seat: panel[1] },
  ]);
});

test("nextRole_oneRefereeThenJudges", () => {
  expect(nextRole([{ role: "KANSA" }])).toBe("REFEREE");
  expect(nextRole([{ role: "REFEREE" }])).toBe("JUDGE");
});

test("boutOf_aGame_givesWhoFightsAndThePanel", () => {
  const game = aGame({ status: "NOT_STARTED" });
  const aka = { ...game.aka, athlete: { id: "a", name: "سالم" } };
  const panel = [
    { referee: { id: "r", name: "ماجد" }, role: "JUDGE" },
  ] as const;

  expect(boutOf({ ...game, aka, panel })).toEqual({
    kind: "found",
    aka: { id: "a", name: "سالم" },
    ao: undefined,
    panel,
    durations: { durationMs: 180_000, offeredMs: [120_000, 180_000] },
  });
});

test.each(["FIGHTING", "TIME_UP", "DECIDED", "APPROVED", "VOIDED"] as const)(
  "boutOf_a%sGame_isNoLongerSetUp",
  (status) => {
    expect(boutOf(aGame({ status }))).toEqual({ kind: "started" });
  },
);

test("durationChoices_offeredAndChosen_listsEachOnceShortestFirst", () => {
  expect(durationChoices([180_000, 90_000], 120_000)).toEqual([
    90_000, 120_000, 180_000,
  ]);
  expect(durationChoices([180_000, 90_000], 90_000)).toEqual([90_000, 180_000]);
  expect(durationChoices([180_000], undefined)).toEqual([180_000]);
});
