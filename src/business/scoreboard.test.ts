import { expect, test } from "vitest";
import { aGame, aResult, aSide } from "./gameFixture.ts";
import { boutState, penaltySteps, standing } from "./scoreboard.ts";

const running = { isRunning: true, remainingMs: 90_000 };
const stopped = { isRunning: false, remainingMs: 90_000 };

test("boutState_clockRunningOrNotStarted_hasNoWord", () => {
  expect(boutState(aGame({ mainClock: running }))).toBeUndefined();
  expect(
    boutState(aGame({ status: "NOT_STARTED", mainClock: stopped })),
  ).toBeUndefined();
});

test.each([
  { status: "FIGHTING", kind: "paused" },
  { status: "TIME_UP", kind: "timeUp" },
  { status: "VOIDED", kind: "voided" },
] as const)("boutState_$status_withTheClockStopped_is_$kind", (row) => {
  expect(boutState(aGame({ status: row.status, mainClock: stopped }))).toEqual({
    kind: row.kind,
  });
});

test("boutState_approved_endsForTheResultsReason", () => {
  const game = aGame({
    status: "APPROVED",
    result: aResult({ reason: "HANTEI", isBothDisqualified: true }),
  });

  expect(boutState(game)).toEqual({
    kind: "ended",
    reason: "HANTEI",
    isBothDisqualified: true,
  });
});

test("standing_resultNotApproved_announcesNobody", () => {
  const game = aGame({ status: "DECIDED", result: aResult() });

  expect(standing(game, "AKA")).toBe("level");
  expect(boutState(game)).toBeUndefined();
});

test.each([
  { name: "win", result: aResult({ winner: "AO" }), aka: "lost", ao: "won" },
  {
    name: "draw",
    result: aResult({ outcome: "DRAW", winner: undefined }),
    aka: "level",
    ao: "level",
  },
  {
    name: "noResult",
    result: aResult({ outcome: "NO_RESULT", winner: undefined }),
    aka: "lost",
    ao: "lost",
  },
])("standing_approved_$name_placesBothSides", ({ result, aka, ao }) => {
  const game = aGame({ status: "APPROVED", result });

  expect(standing(game, "AKA")).toBe(aka);
  expect(standing(game, "AO")).toBe(ao);
});

function given(steps: ReturnType<typeof penaltySteps>): string[] {
  return steps.map(
    (step) =>
      `${step.mark === "chui" ? String(step.number) : step.mark}:${String(step.isGiven)}`,
  );
}

test("penaltySteps_chuiLimit_setsHowManyChuiSteps", () => {
  expect(given(penaltySteps(aSide({ chuiCount: 1 }), 2))).toEqual([
    "1:true",
    "2:false",
    "hansokuChui:false",
    "hansoku:false",
  ]);
});

test("penaltySteps_levelGivenDirectly_leavesTheOnesBelowOpen", () => {
  expect(given(penaltySteps(aSide({ hansokuChuiCount: 1 }), 1))).toEqual([
    "1:false",
    "hansokuChui:true",
    "hansoku:false",
  ]);
});

test("penaltySteps_shikkaku_isNoStep", () => {
  expect(given(penaltySteps(aSide({ shikkakuCount: 1 }), 0))).toEqual([
    "hansokuChui:false",
    "hansoku:false",
  ]);
});
