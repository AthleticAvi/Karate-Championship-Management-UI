import { expect, test } from "vitest";
import { deskNotice, emptyDesk, type Desk, type Failure } from "./desk.ts";
import { aGame } from "./gameFixture.ts";
import { unloadedGame, type LiveGame } from "./liveGame.ts";
import type { Game } from "./game.ts";

function live(game: Partial<Game> = {}, receivedAtMs = 0): LiveGame {
  return { ...unloadedGame, held: { game: aGame(game), receivedAtMs } };
}

function aFailure(entryId: string, fields: Partial<Failure> = {}): Failure {
  return {
    entryId,
    asked: { kind: "clock" },
    reason: "unanswered",
    settledFromMs: 1000,
    ...fields,
  };
}

const recorded = {
  kind: "recorded",
  action: { kind: "startClock", timeShownMs: 1 },
  warnings: [],
} as const;

function failedKinds(desk: Desk, held: LiveGame) {
  const notice = deskNotice(desk, held);
  return notice?.kind === "failed"
    ? notice.groups.map(({ kind, failures }) => [
        kind,
        ...failures.map(({ entryId }) => entryId),
      ])
    : notice;
}

test("deskNotice_unansweredAction_isSettledByTheNextReadOfTheGame", () => {
  const desk = { ...emptyDesk, failures: [aFailure("mine")] };

  expect(failedKinds(desk, unloadedGame)).toEqual([["unanswered", "mine"]]);
  expect(failedKinds(desk, live({}, 1000))).toEqual([["unanswered", "mine"]]);
  expect(failedKinds(desk, live({}, 1001))).toEqual([["notRecorded", "mine"]]);
  expect(failedKinds(desk, live({ entryIds: ["mine"] }, 1001))).toBeUndefined();
});

test("deskNotice_severalFailures_areAllToldOverWhatWasRecordedSince", () => {
  const desk = {
    ...emptyDesk,
    last: recorded,
    failures: [
      aFailure("one", { reason: "refused" }),
      aFailure("two"),
      aFailure("three", { reason: "notSent" }),
      aFailure("four", { reason: "signedOut" }),
      aFailure("five", { reason: "changed" }),
    ],
  };

  expect(failedKinds(desk, live())).toEqual([
    ["unanswered", "two"],
    ["notRecorded", "three", "four"],
    ["changed", "five"],
    ["refused", "one"],
  ]);
});

test("deskNotice_clockTheBackendStopped_staysUntilTheClockIsStartedOrSet", () => {
  const stoppedByBackend = {
    entryId: "recover-1",
    timer: "MAIN",
    action: "PAUSE",
  } as const;
  const desk = { ...emptyDesk, last: recorded, interruptionIds: ["recover-1"] };

  expect(deskNotice(desk, live({ clockActions: [stoppedByBackend] }))).toEqual({
    kind: "clockInterrupted",
  });
  expect(
    deskNotice(
      { ...desk, last: { kind: "blocked", reason: "timeUp" } },
      live({ clockActions: [stoppedByBackend] }),
    ),
  ).toEqual({ kind: "blocked", reason: "timeUp" });
  expect(
    deskNotice(
      desk,
      live({
        clockActions: [
          stoppedByBackend,
          { entryId: "mine", timer: "MAIN", action: "SET_TIME" },
        ],
      }),
    ),
  ).toEqual(recorded);
  expect(deskNotice(emptyDesk, live())).toBeUndefined();
});
