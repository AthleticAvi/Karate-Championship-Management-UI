import { expect, test } from "vitest";
import {
  decide,
  isSamePress,
  whyNotSettled,
  canReopen,
  type MeantPress,
  type Press,
} from "./boutAction.ts";
import type { GameStatus } from "./game.ts";
import {
  aGame,
  aPenaltyEntry,
  aScoreEntry,
  aSenshuEntry,
  aSide,
} from "./gameFixture.ts";

const stopped = { remainingMs: 65_432, isRunning: false, isTimeUp: false };
const running = { ...stopped, isRunning: true };
const start = { kind: "startClock" } as const;
const stop = { kind: "pauseClock" } as const;
const atZero = { remainingMs: 0, isRunning: false, isTimeUp: true };

test.each([stopped, running])(
  "decide_clock_doesWhatWasMeantAtTheTimeShown, running $isRunning",
  (clock) => {
    expect(decide(start, aGame(), clock)).toEqual({
      kind: "act",
      action: { kind: "startClock", timeShownMs: 65_432 },
    });
    expect(decide(stop, aGame(), clock)).toEqual({
      kind: "act",
      action: { kind: "pauseClock", timeShownMs: 65_432 },
    });
  },
);

test.each([
  { status: "FIGHTING", isRunning: true },
  { status: "TIME_UP", isRunning: false },
] as const)("decide_clockAtZeroWhile_$status_startsNothing", (now) => {
  const game = aGame({
    status: now.status,
    mainClock: { isRunning: now.isRunning, remainingMs: 100 },
  });

  [start, stop].forEach((press) => {
    expect(decide(press, game, atZero)).toEqual({
      kind: "blocked",
      reason: "timeUp",
    });
  });
});

test("decide_score_isRecordedWithTheTimeShown", () => {
  expect(
    decide({ kind: "score", side: "AO", level: "IPPON" }, aGame(), running),
  ).toEqual({
    kind: "act",
    action: {
      kind: "record",
      content: { kind: "score", side: "AO", level: "IPPON" },
      clockRemainingMs: 65_432,
    },
  });
});

test("decide_penalty_goesOneStepUpOrDown", () => {
  const game = aGame({
    chuiLimit: 1,
    aka: aSide({ chuiCount: 1, penalties: [aPenaltyEntry(5)] }),
  });

  expect(
    decide({ kind: "nextPenalty", side: "AKA" }, game, stopped),
  ).toMatchObject({
    action: {
      content: { kind: "penalty", side: "AKA", level: "HANSOKU_CHUI" },
    },
  });
  expect(
    decide({ kind: "previousPenalty", side: "AKA" }, game, stopped),
  ).toMatchObject({
    action: { kind: "cancel", target: { entryId: "entry-5" } },
  });
});

test("decide_senshu_awardsItThenWithdrawsIt", () => {
  const press: MeantPress = { kind: "senshu", side: "AKA" };

  expect(decide(press, aGame(), stopped)).toMatchObject({
    action: { content: { kind: "senshu", side: "AKA", change: "AWARDED" } },
  });
  expect(
    decide(press, aGame({ aka: aSide({ hasSenshu: true }) }), stopped),
  ).toMatchObject({
    action: { content: { kind: "senshu", side: "AKA", change: "WITHDRAWN" } },
  });
});

test("decide_undo_cancelsTheNewestEntry", () => {
  const game = aGame({
    ao: aSide({ scores: [aScoreEntry(2)] }),
    senshuRecords: [aSenshuEntry(3, "AO")],
  });

  expect(decide({ kind: "undo" }, game, stopped)).toMatchObject({
    action: { kind: "cancel", target: { entryId: "entry-3" } },
  });
  expect(
    decide({ kind: "cancel", entryId: "entry-2" }, game, stopped),
  ).toMatchObject({
    action: { kind: "cancel", target: { entryId: "entry-2" } },
  });
});

test.each<{ press: MeantPress; reason: string }>([
  { press: { kind: "nextPenalty", side: "AKA" }, reason: "noNextPenalty" },
  { press: { kind: "previousPenalty", side: "AO" }, reason: "noPenalty" },
  { press: { kind: "senshu", side: "AKA" }, reason: "senshuHeld" },
  { press: { kind: "undo" }, reason: "nothingToUndo" },
  { press: { kind: "cancel", entryId: "entry-1" }, reason: "nothingToUndo" },
])("decide_$press.kind_withNothingToDo_saysWhy", ({ press, reason }) => {
  const game = aGame({
    aka: aSide({
      hansokuCount: 1,
      scores: [aScoreEntry(1, { isCancelled: true })],
    }),
    ao: aSide({ hasSenshu: true }),
  });

  expect(decide(press, game, stopped)).toEqual({ kind: "blocked", reason });
});

test.each<GameStatus>(["APPROVED", "VOIDED"])(
  "decide_boutThatIs_%s_recordsNothing",
  (status) => {
    const game = aGame({ status });

    expect(
      decide({ kind: "score", side: "AO", level: "YUKO" }, game, stopped),
    ).toEqual({ kind: "blocked", reason: "boutOver" });
    expect(whyNotSettled(game, false)).toBe("boutOver");
  },
);

test("canReopen_onlyWithAResultStanding", () => {
  const statuses: readonly GameStatus[] = [
    "NOT_STARTED",
    "FIGHTING",
    "TIME_UP",
    "DECIDED",
    "APPROVED",
    "VOIDED",
  ];

  expect(statuses.filter((status) => canReopen(aGame({ status })))).toEqual([
    "DECIDED",
    "APPROVED",
  ]);
});

test("whyNotSettled_runningClock_mustStopFirst", () => {
  expect(whyNotSettled(aGame(), true)).toBe("clockRunning");
  expect(whyNotSettled(aGame(), false)).toBeUndefined();
});

test("isSamePress_tellsPressesApartByAllTheySay", () => {
  const presses: readonly (Press | MeantPress)[] = [
    { kind: "clock" },
    start,
    stop,
    { kind: "undo" },
    { kind: "score", side: "AO", level: "YUKO" },
    { kind: "score", side: "AO", level: "IPPON" },
    { kind: "score", side: "AKA", level: "YUKO" },
    { kind: "nextPenalty", side: "AO" },
    { kind: "previousPenalty", side: "AO" },
    { kind: "nextPenalty", side: "AKA" },
    { kind: "senshu", side: "AO" },
    { kind: "cancel", entryId: "entry-1" },
    { kind: "cancel", entryId: "entry-2" },
  ];

  presses.forEach((one, row) => {
    expect(
      presses.flatMap((other, column) =>
        isSamePress(one, other) ? [column] : [],
      ),
    ).toEqual([row]);
  });
});
