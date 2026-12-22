import { expect, test } from "vitest";
import {
  deskMessages,
  emptyDesk,
  isClockInterrupted,
  isLeftRunning,
  nextClockPress,
  type Asked,
  type Desk,
  type DeskMessage,
  type Failure,
} from "./desk.ts";
import { aGame } from "./gameFixture.ts";
import { unloadedGame, type LiveGame } from "./liveGame.ts";
import type { Game } from "./game.ts";

function live(game: Partial<Game> = {}, receivedAtMs = 0): LiveGame {
  return { ...unloadedGame, held: { game: aGame(game), receivedAtMs } };
}

function aFailure(entryId: string, fields: Partial<Failure> = {}): Failure {
  return {
    entryId,
    asked: { kind: "startClock" },
    reason: "unanswered",
    settledFromMs: 1000,
    isTimeFirst: false,
    ...fields,
  };
}

test.each<{ asked: Asked[]; isRunning: boolean; next: string }>([
  { asked: [], isRunning: false, next: "startClock" },
  { asked: [], isRunning: true, next: "pauseClock" },
  { asked: [{ kind: "undo" }], isRunning: false, next: "startClock" },
  { asked: [{ kind: "startClock" }], isRunning: false, next: "pauseClock" },
  { asked: [{ kind: "startClock" }], isRunning: true, next: "pauseClock" },
  { asked: [{ kind: "pauseClock" }], isRunning: true, next: "pauseClock" },
  { asked: [{ kind: "pauseClock" }], isRunning: false, next: "pauseClock" },
])(
  "nextClockPress_isAStartOnlyOnAClockAtRest: $asked, running $isRunning, $next",
  ({ asked, isRunning, next }) => {
    const pending = asked.map((each, index) => ({
      entryId: `id-${String(index)}`,
      asked: each,
    }));
    const desk = { ...emptyDesk, pending };

    expect(nextClockPress(desk, aGame(), isRunning)).toBe(next);
  },
);

test("nextClockPress_pressSeenInTheGame_countsAsSeenOnly", () => {
  const pending = [{ entryId: "mine", asked: { kind: "pauseClock" } }] as const;
  const seen = aGame({ entryIds: ["mine"] });

  expect(nextClockPress({ ...emptyDesk, pending }, seen, false)).toBe(
    "startClock",
  );
  expect(
    nextClockPress(
      { ...emptyDesk, pending, isStartTooSoon: true },
      seen,
      false,
    ),
  ).toBe("pauseClock");
});

test("isLeftRunning_onlyWithoutAStopOnItsWay", () => {
  const waiting = (kind: "startClock" | "pauseClock"): Desk => ({
    ...emptyDesk,
    pending: [{ entryId: "mine", asked: { kind } }],
  });

  expect(isLeftRunning(emptyDesk, aGame(), true)).toBe(true);
  expect(isLeftRunning(emptyDesk, aGame(), false)).toBe(false);
  expect(isLeftRunning(waiting("startClock"), aGame(), false)).toBe(true);
  expect(isLeftRunning(waiting("pauseClock"), aGame(), true)).toBe(false);
});

const recorded = {
  kind: "recorded",
  action: { kind: "startClock", timeShownMs: 1 },
  warnings: [],
} as const;

const backendStop = {
  entryId: "recover-1",
  timer: "MAIN",
  action: "PAUSE",
} as const;

/** Each message by its kind, with the presses it names. */
function told(desk: Desk, held: LiveGame) {
  return deskMessages(desk, held).map((message: DeskMessage) =>
    "failures" in message
      ? [message.kind, ...message.failures.map(({ entryId }) => entryId)]
      : message.kind,
  );
}

test("deskMessages_startGivenUpOnThatRunsTheClock_saysSoUntilItIsStopped", () => {
  const desk: Desk = {
    ...emptyDesk,
    failures: [aFailure("late")],
    last: { ...recorded, action: { kind: "pauseClock", timeShownMs: 1 } },
  };
  const start = { entryId: "late", timer: "MAIN", action: "START" } as const;
  const stop = { entryId: "stop", timer: "MAIN", action: "PAUSE" } as const;
  const entryIds = ["stop", "late"];
  const mainClock = { isRunning: true, remainingMs: 1 };

  expect(
    told(desk, live({ clockActions: [stop, start], entryIds, mainClock })),
  ).toEqual([["startedLate", "late"]]);
  expect(
    deskMessages(desk, live({ clockActions: [start, stop], entryIds })),
  ).toEqual([desk.last]);
});

test("deskMessages_unansweredAction_isSettledByTheNextReadOfTheGame", () => {
  const desk = { ...emptyDesk, failures: [aFailure("mine")] };

  expect(told(desk, unloadedGame)).toEqual([["unanswered", "mine"]]);
  expect(told(desk, live({}, 1000))).toEqual([["unanswered", "mine"]]);
  expect(told(desk, live({}, 1001))).toEqual([["notRecorded", "mine"]]);
  expect(told(desk, live({ entryIds: ["mine"] }, 1001))).toEqual([]);
});

// Every message at once, so every pair of them is in its order.
test("deskMessages_everythingAtOnce_isAllToldTheOneThatProtectsTheResultFirst", () => {
  const start = { entryId: "late", timer: "MAIN", action: "START" } as const;
  const held = live({
    clockActions: [backendStop, start],
    entryIds: ["recover-1", "late"],
    mainClock: { isRunning: true, remainingMs: 1 },
  });
  const desk: Desk = {
    ...emptyDesk,
    interruptionIds: ["recover-1"],
    failures: [
      aFailure("one", { reason: "refused" }),
      aFailure("two", { reason: "changed" }),
      aFailure("three", { reason: "notSent", isTimeFirst: true }),
      aFailure("four", { reason: "notSent" }),
      aFailure("five", { reason: "signedOut" }),
      aFailure("six"),
      aFailure("late"),
    ],
    last: { kind: "blocked", reason: "noPenalty" },
  };
  const failures = [
    ["unanswered", "six"],
    ["notRecorded", "four", "five"],
    ["timeFirst", "three"],
    ["changed", "two"],
    ["refused", "one"],
  ];

  expect(told(desk, held)).toEqual([
    ["startedLate", "late"],
    "clockInterrupted",
    "blocked",
    ...failures,
  ]);
  // Recorded with a remark, it is told in the same place; with none, it gives way.
  const remarked = { ...recorded, warnings: ["START_AFTER_TIME_UP"] } as const;
  expect(told({ ...desk, last: remarked }, held)).toEqual([
    ["startedLate", "late"],
    "clockInterrupted",
    "recorded",
    ...failures,
  ]);
  expect(told({ ...desk, last: recorded }, held)).toEqual([
    ["startedLate", "late"],
    "clockInterrupted",
    ...failures,
  ]);
  expect(told({ ...emptyDesk, last: recorded }, held)).toEqual(["recorded"]);
});

test("deskMessages_unansweredStopThatAnInterruptionOvertook_isNotToBeRepeated", () => {
  const desk = {
    ...emptyDesk,
    failures: [aFailure("mine", { isTimeFirst: true })],
  };

  expect(told(desk, live({}, 1000))).toEqual([["unanswered", "mine"]]);
  expect(told(desk, live({}, 1001))).toEqual([["timeFirst", "mine"]]);
});

test.each([
  { since: [], isInterrupted: true },
  { since: ["PAUSE"], isInterrupted: true },
  // One that landed late, or came from another window: the time is still a guess.
  { since: ["START"], isInterrupted: true },
  { since: ["ADD_TIME"], isInterrupted: true },
  { since: ["SET_TIME"], isInterrupted: false },
  { since: ["SET_TIME", "START", "PAUSE"], isInterrupted: false },
  { since: ["RESTART"], isInterrupted: false },
  { since: ["TIME_UP"], isInterrupted: false },
] as const)(
  "isClockInterrupted_staysUntilTheTimeIsSet: $since, $isInterrupted",
  ({ since, isInterrupted }) => {
    const desk = { ...emptyDesk, interruptionIds: ["recover-1"] };
    const later = since.map((action, index) => ({
      entryId: `mine-${String(index)}`,
      timer: "MAIN" as const,
      action,
    }));
    const clockActions = [backendStop, ...later];

    expect(isClockInterrupted(desk, aGame({ clockActions }))).toBe(
      isInterrupted,
    );
    expect(isClockInterrupted(emptyDesk, aGame({ clockActions }))).toBe(false);
  },
);

test("isClockInterrupted_boutOver_noTimeLeftToCheck", () => {
  const desk = { ...emptyDesk, interruptionIds: ["recover-1"] };

  expect(
    isClockInterrupted(
      desk,
      aGame({ status: "VOIDED", clockActions: [backendStop] }),
    ),
  ).toBe(false);
  expect(isClockInterrupted(desk, undefined)).toBe(false);
});
