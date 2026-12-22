import { expect, test } from "vitest";
import { noCues } from "../business/cues.ts";
import type { Game } from "../business/game.ts";
import { aGame } from "../business/gameFixture.ts";
import { createCueStore } from "./cueStore.ts";
import { createLiveGameStore } from "./liveGameStore.ts";

const timing = { bannerMs: 2500, bannerMinMs: 1000 };

/** A clock the test moves, with at most one task waiting on it. */
function handClock() {
  let nowMs = 0;
  let due: { readonly atMs: number; readonly task: () => void } | undefined;
  return {
    clock: {
      nowMs: () => nowMs,
      schedule: (task: () => void, delayMs: number) => {
        const mine = { atMs: nowMs + delayMs, task };
        due = mine;
        return () => {
          due = due === mine ? undefined : due;
        };
      },
    },
    isWaiting: () => due !== undefined,
    advanceTo: (untilMs: number) => {
      while (due !== undefined && due.atMs <= untilMs) {
        const { atMs, task } = due;
        due = undefined;
        nowMs = atMs;
        task();
      }
      nowMs = untilMs;
    },
  };
}

function watched() {
  const time = handClock();
  const live = createLiveGameStore();
  const cues = createCueStore(live, time.clock, timing);
  live.dispatch({ kind: "loaded", game: aGame(), receivedAtMs: 0 });
  const clockAction = (
    version: number,
    entryId: string,
    isRunning: boolean,
  ) => {
    const game: Game = aGame({
      version,
      mainClock: { isRunning, remainingMs: 1000 },
      clockActions: [
        { entryId, timer: "MAIN", action: isRunning ? "START" : "PAUSE" },
      ],
    });
    live.dispatch({
      kind: "changed",
      change: { game, action: { kind: "CLOCK_ACTION", entryId } },
      receivedAtMs: 0,
    });
  };
  return { ...time, live, cues, clockAction };
}

test("cueStore_event_isHeldForTheBannersTimeThenGone", () => {
  const { cues, clockAction, advanceTo, isWaiting } = watched();
  let notified = 0;
  cues.subscribe(() => {
    notified += 1;
  });

  clockAction(2, "hajime", true);
  expect(cues.getSnapshot().banner?.cue.kind).toBe("hajime");
  advanceTo(2499);
  expect(cues.getSnapshot().banner?.cue.kind).toBe("hajime");
  advanceTo(2500);

  expect(cues.getSnapshot()).toEqual(noCues);
  expect(notified).toBe(2);
  // At rest nothing is scheduled.
  expect(isWaiting()).toBe(false);
});

test("cueStore_changeWithNoEvent_keepsTheTimeLeft", () => {
  const { live, cues, clockAction, advanceTo } = watched();
  clockAction(2, "hajime", true);
  advanceTo(2000);

  live.dispatch({ kind: "interrupted" });
  advanceTo(2500);

  expect(cues.getSnapshot()).toEqual(noCues);
});

test("cueStore_closed_followsNothingAndSchedulesNothing", () => {
  const { cues, clockAction, isWaiting } = watched();
  clockAction(2, "hajime", true);

  cues.close();
  expect(isWaiting()).toBe(false);
  clockAction(3, "yame", false);

  expect(cues.getSnapshot().banner?.cue.kind).toBe("hajime");
});

test("cueStore_closedAtRest_isClosed", () => {
  const { cues, clockAction } = watched();

  cues.close();
  clockAction(2, "hajime", true);

  expect(cues.getSnapshot()).toEqual(noCues);
});
