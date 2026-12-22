import { expect, test } from "vitest";
import { deskNotice, emptyDesk, type Failure } from "./desk.ts";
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
    atMs: 1000,
    ...fields,
  };
}

const recorded = {
  kind: "recorded",
  action: { kind: "startClock", timeShownMs: 1 },
  warnings: [],
} as const;

test("deskNotice_unansweredAction_isSettledByTheNextReadOfTheGame", () => {
  const failure = aFailure("mine");
  const desk = { ...emptyDesk, failures: [failure] };

  expect(deskNotice(desk, unloadedGame)?.kind).toBe("unanswered");
  expect(deskNotice(desk, live({}, 1000))?.kind).toBe("unanswered");
  expect(deskNotice(desk, live({}, 1001))).toEqual({
    kind: "notRecorded",
    failures: [failure],
  });
  expect(deskNotice(desk, live({ entryIds: ["mine"] }))).toBeUndefined();
});

test("deskNotice_failure_staysOverWhatWasRecordedSince", () => {
  const desk = {
    ...emptyDesk,
    last: recorded,
    failures: [
      aFailure("one", { reason: "refused" }),
      aFailure("two", { reason: "notSent" }),
      aFailure("three", { reason: "signedOut" }),
    ],
  };

  expect(deskNotice(desk, live())).toMatchObject({
    kind: "notRecorded",
    failures: [{ entryId: "two" }, { entryId: "three" }],
  });
  expect(
    deskNotice(
      { ...desk, failures: [aFailure("four", { reason: "changed" })] },
      live(),
    )?.kind,
  ).toBe("changed");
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
