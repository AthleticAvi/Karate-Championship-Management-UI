import { expect, test } from "vitest";
import {
  followCues,
  freshCue,
  nextCueChangeMs,
  noCues,
  settleCues,
  type Cues,
} from "./cues.ts";
import type { Game, GameAction, Penalty, Score } from "./game.ts";
import {
  aGame,
  aPenaltyEntry,
  aResult,
  aScoreEntry,
  aSide,
} from "./gameFixture.ts";
import { applyEvent, unloadedGame, type LiveGame } from "./liveGame.ts";

const timing = { bannerMs: 2500, bannerMinMs: 1000 };

/** A window that has loaded a game, told each change at a time in milliseconds. */
function watching(game: Partial<Game> = {}) {
  let live: LiveGame = applyEvent(unloadedGame, {
    kind: "loaded",
    game: aGame(game),
    receivedAtMs: 0,
  });
  let cues: Cues = noCues;
  const apply = (next: LiveGame, nowMs: number) => {
    cues = followCues(cues, live, next, nowMs, timing);
    live = next;
  };
  return {
    cues: () => cues,
    /** What the banner names, and what waits for it. */
    named: () => [cues.banner?.cue.entryId, ...cues.waiting.map(idOf)],
    change: (nowMs: number, fields: Partial<Game>, action?: GameAction) => {
      const held = live.held?.game ?? aGame();
      apply(
        applyEvent(live, {
          kind: "changed",
          change: {
            game: { ...held, ...fields, version: held.version + 1 },
            action,
          },
          receivedAtMs: nowMs,
        }),
        nowMs,
      );
    },
    reload: (nowMs: number, fields: Partial<Game>) => {
      const held = live.held?.game ?? aGame();
      apply(
        applyEvent(live, {
          kind: "loaded",
          game: { ...held, ...fields, version: held.version + 1 },
          receivedAtMs: nowMs,
        }),
        nowMs,
      );
    },
    wait: (nowMs: number) => {
      cues = settleCues(cues, nowMs, timing);
    },
  };
}

function idOf({ entryId }: { readonly entryId: string }) {
  return entryId;
}

function score(entryId: string, fields: Partial<Score> = {}): Score {
  return { ...aScoreEntry(1), entryId, ...fields };
}

function penalty(entryId: string, fields: Partial<Penalty> = {}): Penalty {
  return { ...aPenaltyEntry(1), entryId, ...fields };
}

function clock(
  entryId: string,
  action: "START" | "PAUSE" | "RESTART",
  isRunning: boolean,
): [Partial<Game>, GameAction] {
  return [
    {
      mainClock: { isRunning, remainingMs: 90_000 },
      clockActions: [
        ...(action === "PAUSE"
          ? [{ entryId: "before", timer: "MAIN", action: "START" } as const]
          : []),
        { entryId, timer: "MAIN", action },
      ],
    },
    { kind: "CLOCK_ACTION", entryId },
  ];
}

test("cues_score_isNamedAndMarkedOnItsSide", () => {
  const window = watching();

  window.change(
    0,
    { ao: aSide({ scores: [score("s1", { level: "IPPON" })] }) },
    { kind: "SCORE", entryId: "s1" },
  );

  const cue = { kind: "score", entryId: "s1", side: "AO", level: "IPPON" };
  expect(window.cues().banner?.cue).toEqual(cue);
  expect(freshCue(window.cues(), "score", "AO")).toEqual(cue);
  expect(freshCue(window.cues(), "score", "AKA")).toBeUndefined();
  expect(freshCue(window.cues(), "penalty", "AO")).toBeUndefined();
});

test("cues_penalty_isNamedOnItsSideWithItsLevel", () => {
  const window = watching();

  window.change(
    0,
    { aka: aSide({ penalties: [penalty("p1", { level: "HANSOKU" })] }) },
    { kind: "PENALTY", entryId: "p1" },
  );

  expect(window.cues().banner?.cue).toEqual({
    kind: "penalty",
    entryId: "p1",
    side: "AKA",
    level: "HANSOKU",
  });
});

test("cues_theSameEntryAgain_isNotRaisedAgain", () => {
  const window = watching();
  const scored = { ao: aSide({ scores: [score("s1")] }) };
  window.change(0, scored, { kind: "SCORE", entryId: "s1" });
  window.wait(2500);

  window.change(3000, scored, { kind: "SCORE", entryId: "s1" });

  expect(window.cues()).toEqual(noCues);
});

test("cues_whatALoadFinds_isNeverRaised", () => {
  const window = watching({ aka: aSide({ scores: [score("old")] }) });

  window.reload(0, {
    aka: aSide({ scores: [score("old"), score("missed")], hasSenshu: true }),
    status: "APPROVED",
    result: aResult(),
    statusChanges: [{ entryId: "a1", kind: "APPROVE" }],
  });

  expect(window.cues()).toEqual(noCues);
});

test("cues_beforeTheGameIsLoaded_areNone", () => {
  expect(followCues(noCues, unloadedGame, unloadedGame, 0, timing)).toBe(
    noCues,
  );
});

test.each([
  ["START", true, "hajime"],
  ["PAUSE", false, "yame"],
  // The clock stays where it is after a start at time up, and a restart only puts the time back.
  ["START", false, undefined],
  ["RESTART", false, undefined],
  // A pause heard late, once the clock runs again.
  ["PAUSE", true, undefined],
] as const)(
  "cues_clock%sLeavingItRunning_%s_names_%s",
  (action, isRunning, kind) => {
    const window = watching();

    window.change(0, ...clock("c1", action, isRunning));

    expect(window.cues().banner?.cue.kind).toBe(kind);
  },
);

test("cues_stopOfAClockAtRest_isNoYame", () => {
  const window = watching();

  window.change(
    0,
    { clockActions: [{ entryId: "c1", timer: "MAIN", action: "PAUSE" }] },
    { kind: "CLOCK_ACTION", entryId: "c1" },
  );

  expect(window.cues().banner).toBeUndefined();
});

test.each([
  { whileIt: "ran", isRunning: true, kind: "yame" },
  // It had run out, which no entry says.
  { whileIt: "stoodAtZero", isRunning: false, kind: undefined },
] as const)(
  "cues_stopAfterTimeAddedWhileTheClock_$whileIt, names $kind",
  ({ isRunning, kind }) => {
    const start = { entryId: "c1", timer: "MAIN", action: "START" } as const;
    const added = { entryId: "c2", timer: "MAIN", action: "ADD_TIME" } as const;
    const stop = { entryId: "c3", timer: "MAIN", action: "PAUSE" } as const;
    const window = watching({
      clockActions: [start, added],
      mainClock: { isRunning, remainingMs: 10_000 },
    });

    window.change(
      0,
      {
        clockActions: [start, added, stop],
        mainClock: { isRunning: false, remainingMs: 10_000 },
      },
      { kind: "CLOCK_ACTION", entryId: "c3" },
    );

    expect(window.cues().banner?.cue.kind).toBe(kind);
  },
);

test("cues_medicalClock_isNotTheBouts", () => {
  const window = watching({ mainClock: { isRunning: true, remainingMs: 1 } });

  window.change(
    0,
    { clockActions: [{ entryId: "c1", timer: "MEDICAL", action: "START" }] },
    { kind: "CLOCK_ACTION", entryId: "c1" },
  );

  expect(window.cues().banner).toBeUndefined();
});

test("cues_senshu_isNamedWhenGivenAndNotWhenWithdrawn", () => {
  const window = watching();

  window.change(
    0,
    { ao: aSide({ hasSenshu: true }) },
    { kind: "SENSHU_RECORD", entryId: "e1" },
  );
  expect(window.cues().banner?.cue).toEqual({
    kind: "senshu",
    entryId: "e1",
    side: "AO",
  });

  window.change(
    100,
    { ao: aSide({ hasSenshu: false }) },
    { kind: "SENSHU_RECORD", entryId: "e2" },
  );
  expect(window.cues()).toEqual(noCues);
});

test("cues_scoreCancelled_leavesTheBannerTheQueueAndTheBoard", () => {
  const window = watching();
  const first = score("s1");
  const second = score("s2");
  window.change(
    0,
    { aka: aSide({ scores: [first] }) },
    { kind: "SCORE", entryId: "s1" },
  );
  window.change(
    100,
    { aka: aSide({ scores: [first, second] }) },
    { kind: "SCORE", entryId: "s2" },
  );
  expect(window.named()).toEqual(["s1", "s2"]);

  window.change(
    200,
    { aka: aSide({ scores: [{ ...first, isCancelled: true }, second] }) },
    { kind: "AMENDMENT", entryId: "x1" },
  );
  expect(window.named()).toEqual(["s2"]);

  window.change(
    300,
    {
      aka: aSide({
        scores: [first, second].map((one) => ({ ...one, isCancelled: true })),
      }),
    },
    { kind: "AMENDMENT", entryId: "x2" },
  );
  expect(window.cues()).toEqual(noCues);
});

test("cues_penaltyCancelled_leavesToo", () => {
  const window = watching();
  const given = penalty("p1");
  window.change(
    0,
    { ao: aSide({ penalties: [given] }) },
    { kind: "PENALTY", entryId: "p1" },
  );
  window.change(100, {}, { kind: "ASSIGNMENT", entryId: "x1" });
  expect(window.named()).toEqual(["p1"]);

  window.change(
    200,
    { ao: aSide({ penalties: [{ ...given, isCancelled: true }] }) },
    { kind: "AMENDMENT", entryId: "x2" },
  );

  expect(window.cues()).toEqual(noCues);
});

test("cues_entryHeardOnceCancelled_isNotRaised", () => {
  const window = watching();

  window.change(
    0,
    { aka: aSide({ scores: [score("s1", { isCancelled: true })] }) },
    { kind: "SCORE", entryId: "s1" },
  );
  window.change(
    0,
    { ao: aSide({ penalties: [penalty("p1", { isCancelled: true })] }) },
    { kind: "PENALTY", entryId: "p1" },
  );

  expect(window.cues()).toEqual(noCues);
});

test("cues_closeTogether_takeTurnsInOrder", () => {
  const window = watching();
  window.change(0, ...clock("yame", "PAUSE", false));
  window.change(
    200,
    { aka: aSide({ scores: [score("s1")] }) },
    { kind: "SCORE", entryId: "s1" },
  );
  window.change(
    400,
    { ao: aSide({ penalties: [penalty("p1")] }) },
    { kind: "PENALTY", entryId: "p1" },
  );
  // Marked on the board at once, whoever has the banner.
  expect(freshCue(window.cues(), "score", "AKA")).toBeDefined();
  expect(freshCue(window.cues(), "penalty", "AO")).toBeDefined();
  expect(window.named()).toEqual(["yame", "s1", "p1"]);

  window.wait(999);
  expect(window.named()).toEqual(["yame", "s1", "p1"]);
  window.wait(1000);
  expect(window.named()).toEqual(["s1", "p1"]);
  window.wait(2000);
  expect(window.named()).toEqual(["p1"]);
  // The last one has its whole time.
  window.wait(4499);
  expect(window.named()).toEqual(["p1"]);
  window.wait(4500);
  expect(window.named()).toEqual([undefined]);
});

test("cues_oneLongOnTheBanner_givesWayAtOnce", () => {
  const window = watching();
  window.change(0, ...clock("yame", "PAUSE", false));

  window.change(
    1500,
    { aka: aSide({ scores: [score("s1")] }) },
    { kind: "SCORE", entryId: "s1" },
  );

  expect(window.named()).toEqual(["s1"]);
});

test("cues_clockChangesAgain_dropsTheOlderWordAboutIt", () => {
  const window = watching();
  window.change(0, ...clock("hajime", "START", true));

  window.change(100, ...clock("yame", "PAUSE", false));
  expect(window.named()).toEqual(["yame"]);

  window.change(
    200,
    { aka: aSide({ scores: [score("s1")] }) },
    { kind: "SCORE", entryId: "s1" },
  );
  window.wait(1100);
  window.change(1200, ...clock("again", "START", true));
  window.change(1300, ...clock("stopped", "PAUSE", false));
  expect(window.named()).toEqual(["s1", "stopped"]);
});

test("cues_approve_isTheWinnersMomentAlone", () => {
  const window = watching();
  window.change(
    0,
    { aka: aSide({ scores: [score("s1")] }) },
    { kind: "SCORE", entryId: "s1" },
  );
  window.change(
    100,
    { status: "DECIDED", result: aResult() },
    { kind: "RESULT", entryId: "r1" },
  );
  expect(window.cues().approvalId).toBeUndefined();

  const approved = {
    status: "APPROVED",
    statusChanges: [{ entryId: "a1", kind: "APPROVE" }],
  } as const;
  window.change(200, approved, { kind: "STATUS_CHANGE", entryId: "a1" });
  expect(window.cues()).toEqual({ ...noCues, approvalId: "a1" });

  // Something else recorded on the finished bout does not announce the winner again.
  window.change(300, {}, { kind: "ASSIGNMENT", entryId: "x1" });
  expect(window.cues()).toEqual({ ...noCues, approvalId: "a1" });

  window.change(
    400,
    { status: "FIGHTING" },
    { kind: "STATUS_CHANGE", entryId: "a2" },
  );
  expect(window.cues()).toEqual(noCues);
});

test("cues_voided_endsThemAll", () => {
  const window = watching();
  window.change(0, ...clock("hajime", "START", true));

  window.change(
    100,
    { status: "VOIDED" },
    { kind: "STATUS_CHANGE", entryId: "v1" },
  );

  expect(window.cues()).toEqual(noCues);
});

test("nextCueChange_isTheEarliestEndAndNoneAtRest", () => {
  const window = watching();
  expect(nextCueChangeMs(window.cues(), timing)).toBeUndefined();
  window.change(0, ...clock("yame", "PAUSE", false));
  expect(nextCueChangeMs(window.cues(), timing)).toBe(2500);

  window.change(
    200,
    { aka: aSide({ scores: [score("s1")] }) },
    { kind: "SCORE", entryId: "s1" },
  );

  expect(nextCueChangeMs(window.cues(), timing)).toBe(1000);
});
