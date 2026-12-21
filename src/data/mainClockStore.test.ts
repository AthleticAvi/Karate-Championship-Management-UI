import { expect, test } from "vitest";
import { aGame } from "../business/gameFixture.ts";
import { createLiveGameStore } from "./liveGameStore.ts";
import { createMainClockStore } from "./mainClockStore.ts";

// Frames and a clock the test moves by hand.
function setUp() {
  const liveGame = createLiveGameStore();
  const pending = new Map<number, () => void>();
  let requested = 0;
  let nowMs = 0;
  const clock = createMainClockStore(liveGame, {
    nowMs: () => nowMs,
    requestFrame: (callback) => {
      requested += 1;
      pending.set(requested, callback);
      return requested;
    },
    cancelFrame: (frame) => {
      pending.delete(frame);
    },
  });
  return {
    clock,
    pending,
    hold: (version: number, isRunning: boolean, remainingMs: number) => {
      liveGame.dispatch({
        kind: "loaded",
        game: aGame({ version, mainClock: { isRunning, remainingMs } }),
        receivedAtMs: nowMs,
      });
    },
    frameAt: (atMs: number) => {
      nowMs = atMs;
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => {
        callback();
      });
    },
  };
}

test("mainClockStore_nothingLoaded_isUndefinedAndAsksForNoFrame", () => {
  const { clock, pending } = setUp();

  expect(clock.getSnapshot()).toBeUndefined();
  expect(pending.size).toBe(0);
});

test("mainClockStore_running_isReadAgainEachFrame", () => {
  const { clock, hold, frameAt } = setUp();
  hold(1, true, 1000);
  const seen: (number | undefined)[] = [];
  clock.subscribe(() => {
    seen.push(clock.getSnapshot()?.remainingMs);
  });

  frameAt(16);
  frameAt(33);

  expect(seen).toEqual([984, 967]);
});

test("mainClockStore_reachesZero_isTimeUpAndAsksForNoMoreFrames", () => {
  const { clock, pending, hold, frameAt } = setUp();
  hold(1, true, 1000);

  frameAt(1200);

  expect(clock.getSnapshot()).toEqual({
    remainingMs: 0,
    isRunning: false,
    isTimeUp: true,
  });
  expect(pending.size).toBe(0);
});

test("mainClockStore_pausedThenResumed_stopsAndCountsOn", () => {
  const { clock, pending, hold, frameAt } = setUp();
  hold(1, true, 1000);
  frameAt(100);
  hold(2, false, 900);
  frameAt(500);
  expect(clock.getSnapshot()?.remainingMs).toBe(900);
  expect(pending.size).toBe(0);

  hold(3, true, 900);
  frameAt(600);

  expect(clock.getSnapshot()?.remainingMs).toBe(800);
});

test("mainClockStore_changesWhileRunning_keepOneFramePending", () => {
  const { pending, hold } = setUp();

  hold(1, true, 1000);
  hold(2, true, 1000);

  expect(pending.size).toBe(1);
});

test("mainClockStore_sameTimeInANewerGame_keepsTheSnapshot", () => {
  const { clock, hold } = setUp();
  hold(1, false, 1000);
  const before = clock.getSnapshot();

  hold(2, false, 1000);

  expect(clock.getSnapshot()).toBe(before);
});

test("close_whileRunning_cancelsTheFrameAndStopsListening", () => {
  const { clock, pending, hold } = setUp();
  hold(1, true, 1000);

  clock.close();
  hold(2, true, 500);

  expect(pending.size).toBe(0);
  expect(clock.getSnapshot()?.remainingMs).toBe(1000);
});
