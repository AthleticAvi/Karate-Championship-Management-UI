import { expect, test } from "vitest";
import type { AbsoluteAction, BoutAction, Press } from "./boutAction.ts";
import { emptyDesk } from "./desk.ts";
import type { Game } from "./game.ts";
import { aGame, aPenaltyEntry, aScoreEntry, aSide } from "./gameFixture.ts";
import { recordActions, type RecordAnswer } from "./recordActions.ts";

type Sent = {
  readonly action: BoutAction;
  readonly entryId: string;
  readonly answer: (answer: RecordAnswer) => void;
  readonly lose: () => void;
};

const yuko: Press = { kind: "score", side: "AO", level: "YUKO" };
const ending: AbsoluteAction = {
  kind: "end",
  expectedVersion: 4,
  timeShownMs: 0,
  result: {
    outcome: "WIN",
    winner: "AO",
    reason: "POINTS",
    isBothDisqualified: false,
  },
};

// A desk over a backend that answers when the test says so.
function open(first = aGame()) {
  const sent: Sent[] = [];
  const log: string[] = [];
  const state = {
    game: first as Game | undefined,
    clock: { remainingMs: 60_000, isRunning: false, isTimeUp: false },
    nowMs: 0,
    desk: emptyDesk,
    deadline: new AbortController(),
    leftMs: 0,
    landLate: (() => undefined) as () => void,
    react: (() => undefined) as () => void,
  };
  let ids = 0;
  const recorder = recordActions({
    send: (action, entryId) =>
      new Promise((resolve, reject) => {
        sent.push({
          action,
          entryId,
          answer: resolve,
          lose: () => {
            reject(new Error("No answer"));
          },
        });
      }),
    read: () =>
      state.game === undefined
        ? undefined
        : { game: state.game, clock: state.clock },
    hold: (game) => {
      state.game = game;
      log.push(`hold ${String(game.version)}`);
    },
    reload: () => log.push("reload"),
    desk: {
      getSnapshot: () => state.desk,
      set: (desk) => {
        state.desk = desk;
      },
    },
    newId: () => {
      ids += 1;
      return `id-${String(ids)}`;
    },
    nowMs: () => state.nowMs,
    giveUp: (afterMs) => {
      state.leftMs = afterMs;
      return state.deadline.signal;
    },
    timing: {
      giveUpAfterMs: 6000,
      retryPauseMs: 300,
      impatientAfterMs: 1000,
      reactionMs: 500,
      lateLandingMs: 10_000,
    },
    // A pause passes at once, and the others when the test says so.
    wait: (delayMs) =>
      delayMs === 300
        ? Promise.resolve()
        : new Promise((resolve) => {
            state[delayMs === 500 ? "react" : "landLate"] = resolve;
          }),
    reportError: () => log.push("error"),
  });
  const settle = () =>
    new Promise((resolve) => {
      setTimeout(resolve);
    });
  const showClock = (isRunning: boolean) => {
    state.clock = { ...state.clock, isRunning };
    recorder.noteClock(state.clock);
  };
  /** Shows the game as the change stream brings it. */
  const show = (game: Partial<Game>, isRunning: boolean) => {
    state.game = aGame(game);
    showClock(isRunning);
  };
  return { recorder, sent, log, state, settle, show, showClock };
}

function recorded(game: Partial<Game> = {}): RecordAnswer {
  return { kind: "recorded", game: aGame(game), warnings: [] };
}

test("press_twoQuickOnes_areSentOneAfterTheOtherEachOnTheGameBeforeIt", async () => {
  const { recorder, sent, state, settle } = open(aGame({ chuiLimit: 1 }));
  const next: Press = { kind: "nextPenalty", side: "AKA" };

  recorder.press(next);
  recorder.press(next);
  expect(sent).toHaveLength(1);
  expect(state.desk.pending.map(({ asked }) => asked)).toEqual([next, next]);
  sent[0]?.answer(
    recorded({
      chuiLimit: 1,
      aka: aSide({ chuiCount: 1, penalties: [aPenaltyEntry(1)] }),
    }),
  );
  await settle();
  sent[1]?.answer(recorded());
  await recorder.settled();

  expect(sent.map(({ action }) => action)).toMatchObject([
    { content: { level: "CHUI" } },
    { content: { level: "HANSOKU_CHUI" } },
  ]);
  expect(new Set(sent.map(({ entryId }) => entryId)).size).toBe(2);
  expect(state.desk.pending).toEqual([]);
  expect(state.desk.last).toMatchObject({ kind: "recorded" });
});

test("press_clockTwiceBeforeTheAnswer_startsThenStopsAtTheTimeOfEachPress", async () => {
  const { recorder, sent, settle } = open();

  recorder.press({ kind: "clock" });
  recorder.press({ kind: "clock" });
  sent[0]?.answer(recorded());
  await settle();

  expect(sent.map(({ action }) => action.kind)).toEqual([
    "startClock",
    "pauseClock",
  ]);
});

test("press_sameOneAgainAfterALongWait_isNotRepeatedAndSaysSo", async () => {
  const { recorder, sent, state, settle } = open();

  recorder.press(yuko);
  state.nowMs = 1001;
  recorder.press(yuko);
  recorder.press({ kind: "clock" });

  expect(state.desk.last).toEqual({
    kind: "blocked",
    reason: "stillRecording",
  });
  expect(state.desk.pending.map(({ asked }) => asked)).toEqual([
    yuko,
    { kind: "startClock" },
  ]);
  sent[0]?.answer(recorded());
  await settle();
  expect(sent.map(({ action }) => action.kind)).toEqual([
    "record",
    "startClock",
  ]);
});

test("press_noAnswer_isSentAgainUnderTheSameId", async () => {
  const { recorder, sent, log, state, settle } = open();

  recorder.press(yuko);
  sent[0]?.lose();
  await settle();
  sent[1]?.answer(recorded({ version: 2 }));
  await recorder.settled();

  expect(sent.map(({ entryId }) => entryId)).toEqual(["id-1", "id-1"]);
  expect(log).toEqual(["error", "hold 2"]);
  expect(state.desk.failures).toEqual([]);
});

test("press_noAnswerInTime_failsWithEverythingWaitingBehindIt", async () => {
  const { recorder, sent, log, state, settle } = open();
  state.nowMs = 5;

  recorder.press(yuko);
  recorder.press({ kind: "clock" });
  state.deadline.abort();
  sent[0]?.lose();
  await recorder.settled();

  expect(sent).toHaveLength(1);
  expect(state.desk.failures).toMatchObject([
    { entryId: "id-1", reason: "unanswered", settledFromMs: 10_005 },
    { entryId: "id-2", reason: "notSent", asked: { kind: "startClock" } },
  ]);
  expect(state.desk.pending).toEqual([]);
  expect(log).toEqual(["error", "reload"]);

  // What was still at work over there has landed by now, or never will.
  state.landLate();
  await settle();
  expect(log).toEqual(["error", "reload", "reload"]);
});

test("press_refused_saysSoReadsTheGameAgainAndGoesOn", async () => {
  const { recorder, sent, log, state, settle } = open();

  recorder.press(yuko);
  recorder.press({ kind: "clock" });
  sent[0]?.answer({ kind: "refused" });
  await settle();
  sent[1]?.answer(recorded());
  await recorder.settled();

  expect(state.desk.failures).toMatchObject([
    { entryId: "id-1", reason: "refused", asked: { kind: "record" } },
  ]);
  expect(log[0]).toBe("reload");
  expect(sent).toHaveLength(2);

  recorder.dismiss(["id-1"]);
  expect(state.desk.failures).toEqual([]);
});

test("press_signedOut_sendsNothingMore", async () => {
  const { recorder, sent, state } = open();

  recorder.press(yuko);
  recorder.press({ kind: "clock" });
  sent[0]?.answer({ kind: "signedOut" });
  await recorder.settled();

  expect(sent).toHaveLength(1);
  expect(state.desk.failures.map(({ reason }) => reason)).toEqual([
    "signedOut",
    "notSent",
  ]);
});

test("record_versionNoLongerTheLatest_showsTheGameAsItNowStands", async () => {
  const { recorder, sent, log, state } = open();

  recorder.record(ending);
  sent[0]?.answer({ kind: "changed", game: aGame({ version: 9 }) });
  await recorder.settled();

  expect(sent[0]?.action).toEqual(ending);
  expect(log).toContain("hold 9");
  expect(state.desk.failures).toMatchObject([
    { reason: "changed", asked: { kind: "end" } },
  ]);
});

test("record_whileSomethingIsBeingRecorded_isNotSent", async () => {
  const { recorder, sent, state } = open();

  recorder.press(yuko);
  recorder.record(ending);

  expect(state.desk.last).toEqual({
    kind: "blocked",
    reason: "stillRecording",
  });
  sent[0]?.answer(recorded());
  await recorder.settled();
  expect(sent).toHaveLength(1);
});

test("press_undoRightAfterAScore_takesThatScoreBack", async () => {
  const { recorder, sent, settle } = open();

  recorder.press(yuko);
  recorder.press({ kind: "undo" });
  sent[0]?.answer(recorded({ ao: aSide({ scores: [aScoreEntry(8)] }) }));
  await settle();

  expect(sent[1]?.action).toMatchObject({
    kind: "cancel",
    target: { entryId: "entry-8" },
  });
});

test("press_nothingToDo_sendsNothingAndSaysWhy", async () => {
  const { recorder, sent, state } = open();

  recorder.press({ kind: "undo" });
  await recorder.settled();

  expect(sent).toEqual([]);
  expect(state.desk.last).toEqual({ kind: "blocked", reason: "nothingToUndo" });
});

test("press_gameNotLoadedYet_saysSo", () => {
  const { recorder, sent, state } = open();
  state.game = undefined;

  recorder.press(yuko);

  expect(sent).toEqual([]);
  expect(state.desk.last).toEqual({ kind: "blocked", reason: "loading" });
});

test("press_recordedWithWarnings_keepsThoseTheScorekeeperCanActOn", async () => {
  const { recorder, sent, state } = open();

  recorder.press(yuko);
  sent[0]?.answer({
    kind: "recorded",
    game: aGame(),
    warnings: ["CLOCK_REMAINING_OUT_OF_TOLERANCE", "SCORE_BEFORE_START"],
  });
  await recorder.settled();

  expect(state.desk.last).toMatchObject({ warnings: ["SCORE_BEFORE_START"] });
});

test("noteInterruptions_slowerOlderRead_losesNone", () => {
  const { recorder, state } = open();

  recorder.noteInterruptions(["one"]);
  recorder.noteInterruptions(["one", "two"]);
  recorder.noteInterruptions([]);

  expect(state.desk.interruptionIds).toEqual(["one", "two"]);
});

const clockPress: Press = { kind: "clock" };

function kinds(sent: readonly Sent[]) {
  return sent.map(({ action }) => action.kind);
}

/** The change stream brings the entry before the write that made it is answered, or it does not. */
const orders = ["streamFirst", "answerFirst"] as const;

test.each(
  orders.flatMap((order) => [100, 1500].map((afterMs) => ({ order, afterMs }))),
)(
  "press_clockWhileAStartIsUnanswered_stopsIt, $order, $afterMs ms later",
  async ({ order, afterMs }) => {
    const { recorder, sent, state, settle, show } = open();

    recorder.press(clockPress);
    if (order === "streamFirst") {
      show({ entryIds: ["id-1"] }, true);
    }
    state.nowMs = afterMs;
    recorder.press(clockPress);
    sent[0]?.answer(recorded());
    await settle();

    expect(kinds(sent)).toEqual(["startClock", "pauseClock"]);
  },
);

test.each(
  orders.flatMap((order) => [100, 1500].map((afterMs) => ({ order, afterMs }))),
)(
  "press_clockWhileAStopIsUnanswered_neverStartsIt, $order, $afterMs ms later",
  async ({ order, afterMs }) => {
    const { recorder, sent, state, settle, show, showClock } = open();
    showClock(true);

    recorder.press(clockPress);
    if (order === "streamFirst") {
      show({ entryIds: ["id-1"] }, false);
    }
    state.nowMs = afterMs;
    recorder.press(clockPress);

    expect(state.desk.last).toEqual({
      kind: "blocked",
      reason: order === "streamFirst" ? "alreadyStopped" : "stillRecording",
    });
    sent[0]?.answer(recorded());
    await settle();
    expect(kinds(sent)).toEqual(["pauseClock"]);
  },
);

test("press_clockJustSeenToStop_isAStopUntilAPersonCanHaveSeenIt", async () => {
  const { recorder, sent, state, settle, showClock } = open();
  showClock(true);
  // Stopped from anywhere: here, another window, or the backend itself.
  showClock(false);
  const endFirst = state.react;

  recorder.press(clockPress);
  expect(state.desk.last).toEqual({
    kind: "blocked",
    reason: "alreadyStopped",
  });
  showClock(true);
  recorder.press(clockPress);
  expect(kinds(sent)).toEqual(["pauseClock"]);
  showClock(false);
  sent[0]?.answer(recorded());
  await settle();

  // The first stop's time is over, the second one's is not.
  endFirst();
  await settle();
  recorder.press(clockPress);
  expect(kinds(sent)).toEqual(["pauseClock"]);
  state.react();
  await settle();
  recorder.press(clockPress);
  expect(kinds(sent)).toEqual(["pauseClock", "startClock"]);
});

test("press_clockRanOut_isNoStopToWaitFor", () => {
  const { recorder, state, showClock } = open();
  showClock(true);

  state.clock = { remainingMs: 0, isRunning: false, isTimeUp: true };
  recorder.noteClock(state.clock);

  expect(state.desk.isStartTooSoon).toBe(false);
});

test("press_stopSeenWhileItsAnswerIsLate_leavesTheClockFreeToStartAndToStop", async () => {
  const { recorder, state, settle, show, showClock } = open();
  showClock(true);
  recorder.press(clockPress);
  show({ entryIds: ["id-1"] }, false);
  state.react();
  await settle();

  recorder.press(clockPress);
  // Seen running again before the first stop is answered: this stop is one more.
  showClock(true);
  recorder.press(clockPress);

  expect(state.desk.pending.map(({ asked }) => asked.kind)).toEqual([
    "pauseClock",
    "startClock",
    "pauseClock",
  ]);
});

test("press_againAfterAStopRecordedWithAWarning_keepsTheWarning", async () => {
  const { recorder, sent, state, settle, showClock } = open();
  showClock(true);
  recorder.press(clockPress);
  showClock(false);
  sent[0]?.answer({
    kind: "recorded",
    game: aGame(),
    warnings: ["TIME_SHOWN_OUT_OF_TOLERANCE"],
  });
  await settle();

  recorder.press(clockPress);

  expect(state.desk.last).toMatchObject({
    kind: "recorded",
    warnings: ["TIME_SHOWN_OUT_OF_TOLERANCE"],
  });
  expect(sent).toHaveLength(1);
});

test("press_rightAfterAStartIsGivenUpOn_isAStop", async () => {
  const { recorder, sent, state, settle } = open();
  recorder.press(clockPress);
  state.deadline.abort();
  sent[0]?.lose();
  state.deadline = new AbortController();
  await recorder.settled();

  recorder.press(clockPress);
  expect(kinds(sent)).toEqual(["startClock", "pauseClock"]);
  sent[1]?.answer(recorded());
  await settle();
  state.react();
  await settle();

  recorder.press(clockPress);
  expect(kinds(sent)).toEqual(["startClock", "pauseClock", "startClock"]);
});

test("press_stopBehindAStartWithNoAnswer_isSentAllTheSame", async () => {
  const { recorder, sent, state, settle } = open();

  recorder.press(clockPress);
  recorder.press(yuko);
  recorder.press(clockPress);
  // Given up on after the stop's own time, too, has passed: it starts anew.
  state.nowMs = 6300;
  state.deadline.abort();
  sent[0]?.lose();
  state.deadline = new AbortController();
  await settle();
  expect(state.leftMs).toBe(6000);
  sent[1]?.answer(recorded());
  await recorder.settled();

  expect(kinds(sent)).toEqual(["startClock", "pauseClock"]);
  expect(state.desk.failures).toMatchObject([
    { reason: "unanswered", asked: { kind: "startClock" } },
    { reason: "notSent", asked: yuko },
  ]);
  expect(state.desk.last).toMatchObject({
    kind: "recorded",
    action: { kind: "pauseClock" },
  });
});

test("press_stopRecordedOnAClockNeverSeenToRun_isFollowedByNoStartAtOnce", async () => {
  const { recorder, sent, state, settle } = open();
  recorder.press(clockPress);
  recorder.press(clockPress);
  sent[0]?.answer({ kind: "refused" });
  await settle();
  state.react();
  await settle();
  sent[1]?.answer(recorded());
  await settle();

  recorder.press(clockPress);

  expect(kinds(sent)).toEqual(["startClock", "pauseClock"]);
});

test("press_failsAfterAnotherWasBlocked_isNotToldWithThatReason", async () => {
  const { recorder, sent, state } = open();
  recorder.press({ kind: "undo" });
  await recorder.settled();
  expect(state.desk.last).toMatchObject({ reason: "nothingToUndo" });

  recorder.press(yuko);
  sent[0]?.answer({ kind: "refused" });
  await recorder.settled();

  expect(state.desk.last).toBeUndefined();
});

test("press_stopBehindATimeThatWasNotSet_isNotSentWithThatTime", async () => {
  const { recorder, sent, state } = open();

  recorder.record(setTime);
  recorder.press(clockPress);
  recorder.press(clockPress);
  sent[0]?.answer({ kind: "changed", game: aGame() });
  await recorder.settled();

  expect(sent).toHaveLength(1);
  expect(state.desk.failures.map(({ reason }) => reason)).toEqual([
    "changed",
    "notSent",
    "notSent",
  ]);
});

test("press_stopBehindASignOut_isNamedAsNotSent", async () => {
  const { recorder, sent, state } = open();

  recorder.press(clockPress);
  recorder.press(clockPress);
  sent[0]?.answer({ kind: "signedOut" });
  await recorder.settled();

  expect(sent).toHaveLength(1);
  expect(state.desk.failures).toMatchObject([
    { reason: "signedOut", asked: { kind: "startClock" } },
    { reason: "notSent", asked: { kind: "pauseClock" } },
  ]);
});

const oneChui = {
  chuiLimit: 1,
  aka: aSide({ chuiCount: 1, penalties: [aPenaltyEntry(8)] }),
};
const twoChui = {
  aka: aSide({
    chuiCount: 2,
    penalties: [aPenaltyEntry(7), aPenaltyEntry(8)],
  }),
};

// The other presses that depend on where the bout stands: the second of two counts the first once.
test.each(
  orders.flatMap((order) => [
    {
      order,
      first: { kind: "nextPenalty", side: "AKA" } as const,
      before: { chuiLimit: 1 },
      after: oneChui,
      second: { content: { level: "HANSOKU_CHUI" } },
    },
    {
      order,
      first: { kind: "previousPenalty", side: "AKA" } as const,
      before: twoChui,
      after: {
        aka: aSide({
          chuiCount: 1,
          penalties: [
            aPenaltyEntry(7),
            aPenaltyEntry(8, { isCancelled: true }),
          ],
        }),
      },
      second: { target: { entryId: "entry-7" } },
    },
    {
      order,
      first: { kind: "senshu", side: "AKA" } as const,
      before: {},
      after: { aka: aSide({ hasSenshu: true }) },
      second: { content: { change: "WITHDRAWN" } },
    },
    {
      order,
      first: { kind: "undo" } as const,
      before: { ao: aSide({ scores: [aScoreEntry(7), aScoreEntry(8)] }) },
      after: {
        ao: aSide({
          scores: [aScoreEntry(7), aScoreEntry(8, { isCancelled: true })],
        }),
      },
      second: { target: { entryId: "entry-7" } },
    },
  ]),
)(
  "press_twice_countsTheFirstOnce, $first.kind, $order",
  async ({ order, first, before, after, second }) => {
    const { recorder, sent, settle, show } = open(aGame(before));

    recorder.press(first);
    if (order === "streamFirst") {
      show(after, false);
    }
    recorder.press(first);
    sent[0]?.answer(recorded(after));
    await settle();

    expect(sent[1]?.action).toMatchObject(second);
  },
);

const setTime: AbsoluteAction = {
  kind: "setTime",
  expectedVersion: 4,
  timeShownMs: 0,
  remainingMs: 30_000,
};

test("press_startRightAfterSettingTheTime_startsFromTheTimeSet", async () => {
  const { recorder, sent, state, settle } = open();
  state.clock = { remainingMs: 0, isRunning: false, isTimeUp: true };

  recorder.record(setTime);
  recorder.press({ kind: "clock" });
  sent[0]?.answer(recorded());
  await settle();

  expect(sent[1]?.action).toEqual({ kind: "startClock", timeShownMs: 30_000 });
});

test("press_startBehindATimeThatWasNotSet_isNotSent", async () => {
  const { recorder, sent, state } = open();

  recorder.record(setTime);
  recorder.press({ kind: "clock" });
  sent[0]?.answer({ kind: "changed", game: aGame() });
  await recorder.settled();

  expect(sent).toHaveLength(1);
  expect(state.desk.failures.map(({ reason }) => reason)).toEqual([
    "changed",
    "notSent",
  ]);
});

test("press_waitedTooLongBehindOthers_isNotSentAnyMore", async () => {
  const { recorder, sent, state, settle } = open();

  recorder.press(yuko);
  state.nowMs = 1000;
  recorder.press({ kind: "undo" });
  recorder.press({ kind: "clock" });
  state.nowMs = 5000;
  sent[0]?.answer(recorded({ ao: aSide({ scores: [aScoreEntry(8)] }) }));
  await settle();
  expect(state.leftMs).toBe(2000);
  state.nowMs = 7000;
  sent[1]?.answer(recorded());
  await recorder.settled();

  expect(sent).toHaveLength(2);
  expect(state.desk.failures).toMatchObject([
    { reason: "notSent", asked: { kind: "startClock" } },
  ]);
});

test("leave_somethingOnItsWay_goesOnlyOnceItIsRecorded", async () => {
  const { recorder, sent, log } = open();
  const go = () => log.push("go");

  recorder.press(yuko);
  const leaving = recorder.leave(go);
  expect(log).toEqual([]);
  sent[0]?.answer(recorded({ version: 2 }));
  await leaving;

  expect(log).toEqual(["hold 2", "go"]);
});

test("leave_whatWasOnItsWayFailed_staysToSaySoOnce", async () => {
  const { recorder, sent, log } = open();
  const go = () => log.push("go");

  recorder.press(yuko);
  const leaving = recorder.leave(go);
  sent[0]?.answer({ kind: "refused" });
  await leaving;
  expect(log).toEqual(["reload"]);
  await recorder.leave(go);

  expect(log).toEqual(["reload", "go"]);
});

test("leave_clockRunning_staysAndSaysWhy", async () => {
  const { recorder, log, state } = open();
  state.clock = { ...state.clock, isRunning: true };

  await recorder.leave(() => log.push("go"));

  expect(log).toEqual([]);
  expect(state.desk.last).toEqual({ kind: "blocked", reason: "clockRunning" });
});

const backendStop = {
  entryId: "recover-1",
  timer: "MAIN",
  action: "PAUSE",
} as const;
const interrupted = {
  clockActions: [backendStop],
  entryIds: ["recover-1"],
} as const;

test("press_startWhileTheTimeIsTheBackendsGuess_waitsForTheTimeToBeSet", async () => {
  const { recorder, sent, state, settle } = open(aGame(interrupted));
  recorder.noteInterruptions(["recover-1"]);

  recorder.press({ kind: "clock" });
  await recorder.settled();
  expect(sent).toEqual([]);
  expect(state.desk.last).toEqual({
    kind: "blocked",
    reason: "timeUnconfirmed",
  });

  recorder.record({
    kind: "setTime",
    expectedVersion: 1,
    timeShownMs: 60_000,
    remainingMs: 60_000,
  });
  // Pressed while the time is still on its way: it is decided once that is set.
  recorder.press({ kind: "clock" });
  const timeSet = {
    entryId: "id-2",
    timer: "MAIN",
    action: "SET_TIME",
  } as const;
  sent[0]?.answer(recorded({ clockActions: [backendStop, timeSet] }));
  await settle();
  expect(sent.map(({ action }) => action.kind)).toEqual([
    "setTime",
    "startClock",
  ]);
});

test("press_stopWhileTheTimeIsTheBackendsGuess_isSentAllTheSame", () => {
  const { recorder, sent, show } = open(aGame(interrupted));
  recorder.noteInterruptions(["recover-1"]);
  // A start given up on has landed late.
  show(interrupted, true);

  recorder.press({ kind: "clock" });

  expect(sent.map(({ action }) => action.kind)).toEqual(["pauseClock"]);
});

test("fail_clockPressAnInterruptionOvertook_isNotToBeDoneAgainEvenOnceTheTimeIsSet", async () => {
  const { recorder, sent, state, settle, show, showClock } = open();
  const timeFirst = () =>
    state.desk.failures.map(({ asked, isTimeFirst }) => [
      asked.kind,
      isTimeFirst,
    ]);
  const loseAll = async () => {
    state.deadline.abort();
    sent.at(-1)?.lose();
    await settle();
    state.deadline = new AbortController();
  };
  showClock(true);
  recorder.press({ kind: "clock" });
  recorder.press(yuko);
  await loseAll();
  expect(timeFirst()).toEqual([
    ["pauseClock", false],
    ["score", false],
  ]);

  // The backend is back, and told what it did to the clock.
  recorder.noteInterruptions(["recover-1"]);
  show(interrupted, false);
  expect(timeFirst()).toEqual([
    ["pauseClock", true],
    ["score", false],
  ]);
  // One more fails while the time is still to be confirmed: a stop, for the start may have landed.
  show(interrupted, true);
  recorder.press({ kind: "clock" });
  await loseAll();
  expect(timeFirst().at(-1)).toEqual(["pauseClock", true]);

  // Told of the same one again after the time was set, a later failure is one like any other.
  show(
    {
      clockActions: [
        backendStop,
        { ...backendStop, entryId: "set", action: "SET_TIME" },
      ],
    },
    true,
  );
  recorder.press({ kind: "clock" });
  await loseAll();
  recorder.noteInterruptions(["recover-1"]);
  expect(timeFirst().at(-1)).toEqual(["pauseClock", false]);
});

const tenMore: Press = { kind: "addTime", amountMs: 10_000 };
const addedTen = {
  entryIds: ["id-1"],
  mainClock: { isRunning: false, remainingMs: 10_000 },
};
const atZero = { remainingMs: 0, isRunning: false, isTimeUp: true };

/** The stream brings the time added before the next press, or nothing does until the answer. */
test.each(orders)(
  "press_startRightAfterTimeAddedAtZero_startsFromTheTimeAdded, $0",
  async (order) => {
    const { recorder, sent, state, settle } = open(aGame());
    state.clock = atZero;
    recorder.press(tenMore);
    if (order === "streamFirst") {
      state.game = aGame(addedTen);
      state.clock = { ...atZero, remainingMs: 10_000, isTimeUp: false };
    }

    recorder.press({ kind: "clock" });
    recorder.press(yuko);
    sent[0]?.answer(recorded(addedTen));
    await settle();
    sent[1]?.answer(recorded(addedTen));
    await settle();

    expect(sent.map(({ action }) => action)).toMatchObject([
      { ...tenMore, timeShownMs: 0 },
      { kind: "startClock", timeShownMs: 10_000 },
      { kind: "record", clockRemainingMs: 10_000 },
    ]);
  },
);

test("press_startBehindTimeThatWasRefused_isNotSentFromZero", async () => {
  const { recorder, sent, state } = open();
  state.clock = atZero;

  recorder.press(tenMore);
  recorder.press({ kind: "clock" });
  sent[0]?.answer({ kind: "refused" });
  await recorder.settled();

  expect(sent).toHaveLength(1);
  expect(state.desk.last).toEqual({ kind: "blocked", reason: "timeUp" });
});

test("press_timeAddedLongAfterItsPress_hasNoTimeToCheck", async () => {
  const { recorder, sent, state } = open();
  const warnings = [
    "TIME_SHOWN_OUT_OF_TOLERANCE",
    "CLOCK_ACTION_AFTER_RESULT",
  ] as const;

  recorder.press(tenMore);
  sent[0]?.answer({ kind: "recorded", game: aGame(), warnings });
  await recorder.settled();

  expect(state.desk.last).toMatchObject({
    warnings: ["CLOCK_ACTION_AFTER_RESULT"],
  });
});

test("press_addTimeTwiceAtOnce_addsBothAndEachOnce", async () => {
  const { recorder, sent, state, settle } = open();

  recorder.press(tenMore);
  recorder.press(tenMore);
  sent[0]?.lose();
  await settle();
  sent[1]?.answer(recorded({ entryIds: ["id-1"] }));
  await settle();

  expect(sent.map(({ entryId }) => entryId)).toEqual(["id-1", "id-1", "id-2"]);
  // The second is pressed on what the first makes of the clock.
  expect(sent[2]?.action).toMatchObject({ timeShownMs: 70_000 });
  // After a second without an answer, one more is impatience.
  state.nowMs = 1001;
  recorder.press(tenMore);
  expect(state.desk.last).toEqual({
    kind: "blocked",
    reason: "stillRecording",
  });
  recorder.press({ kind: "addTime", amountMs: 20_000 });
  expect(state.desk.pending).toHaveLength(2);
});

test("press_stopBehindTimeStillToBeAdded_goesBeforeIt", async () => {
  const { recorder, sent, settle, showClock } = open();
  showClock(true);

  recorder.press(tenMore);
  recorder.press(tenMore);
  recorder.press(tenMore);
  recorder.press({ kind: "clock" });
  for (const at of [0, 1, 2]) {
    sent[at]?.answer(
      recorded({ entryIds: sent.slice(0, at + 1).map((one) => one.entryId) }),
    );
    await settle();
  }

  // Only what was sent before the stop is in the time it stops at.
  expect(sent.map(({ action }) => [action.kind, action])).toMatchObject([
    ["addTime", {}],
    ["pauseClock", { timeShownMs: 70_000 }],
    ["addTime", {}],
    ["addTime", {}],
  ]);
});

test("press_stopBehindAScore_keepsItsTurn", async () => {
  const { recorder, sent, settle, showClock } = open();
  showClock(true);

  recorder.press(tenMore);
  recorder.press(yuko);
  recorder.press({ kind: "clock" });
  sent[0]?.answer(recorded());
  await settle();
  sent[1]?.answer(recorded());
  await settle();

  expect(kinds(sent)).toEqual(["addTime", "record", "pauseClock"]);
});

test("press_stopAsTheTimeAddedHasNoAnswer_isSentEvenAtZero", async () => {
  const { recorder, sent, state, settle } = open(aGame({ status: "TIME_UP" }));
  state.clock = atZero;

  recorder.press(tenMore);
  // The backend may have run the clock on: it is a stop, whatever is seen here.
  recorder.press({ kind: "clock" });
  state.deadline.abort();
  sent[0]?.lose();
  state.deadline = new AbortController();
  await settle();
  expect(kinds(sent)).toEqual(["addTime", "pauseClock"]);
  sent[1]?.answer(recorded({ status: "TIME_UP" }));
  await settle();

  // Still in doubt, a later press is one more stop.
  recorder.press({ kind: "clock" });
  expect(kinds(sent)).toEqual(["addTime", "pauseClock", "pauseClock"]);
});

test("press_timeAddedFails_holdsBackNoStart", async () => {
  const { recorder, sent, state, settle } = open();

  recorder.press(tenMore);
  sent[0]?.answer({ kind: "refused" });
  await settle();
  recorder.press({ kind: "clock" });

  expect(state.desk.isStartTooSoon).toBe(false);
  expect(kinds(sent)).toEqual(["addTime", "startClock"]);
});

test("press_addTimeWhileTheTimeIsTheBackendsGuess_waitsForTheTimeToBeSet", async () => {
  const { recorder, sent, state } = open(aGame(interrupted));
  recorder.noteInterruptions(["recover-1"]);

  recorder.press(tenMore);
  await recorder.settled();

  expect(sent).toEqual([]);
  expect(state.desk.last).toEqual({
    kind: "blocked",
    reason: "timeUnconfirmed",
  });
});

test("fail_timeAddedAnInterruptionOvertook_isNotToBeAddedAgain", async () => {
  const { recorder, sent, state } = open();
  recorder.press(tenMore);
  state.deadline.abort();
  sent[0]?.lose();
  await recorder.settled();
  expect(state.desk.failures).toMatchObject([{ isTimeFirst: false }]);

  recorder.noteInterruptions(["recover-1"]);

  expect(state.desk.failures).toMatchObject([{ isTimeFirst: true }]);
});
