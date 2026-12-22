import { expect, test } from "vitest";
import type { GameStatus } from "./game.ts";
import { aGame } from "./gameFixture.ts";
import { applyEvent, unloadedGame, type LiveGame } from "./liveGame.ts";
import {
  isNearEnd,
  needsTimeUpRead,
  readMainClock,
  readTime,
  toMinutesAndSeconds,
} from "./mainClock.ts";
import { defaultSettings } from "./settings.ts";

type Answer = {
  readonly version: number;
  readonly isRunning: boolean;
  readonly remainingMs: number;
  readonly receivedAtMs: number;
};

function answer(
  live: LiveGame,
  { version, isRunning, remainingMs, receivedAtMs }: Answer,
): LiveGame {
  return applyEvent(live, {
    kind: "loaded",
    game: aGame({ version, mainClock: { isRunning, remainingMs } }),
    receivedAtMs,
  });
}

const started = answer(unloadedGame, {
  version: 1,
  isRunning: true,
  remainingMs: 10_000,
  receivedAtMs: 500,
});

test("readMainClock_running_countsDownFromTheArrival", () => {
  expect(readMainClock(started, 3500)).toEqual({
    remainingMs: 7000,
    isRunning: true,
    isTimeUp: false,
  });
});

test("readMainClock_paused_holdsTheTimeThePauseRecorded", () => {
  const paused = answer(started, {
    version: 2,
    isRunning: false,
    remainingMs: 6900,
    receivedAtMs: 3600,
  });

  expect(readMainClock(paused, 60_000)).toEqual({
    remainingMs: 6900,
    isRunning: false,
    isTimeUp: false,
  });
});

test("readMainClock_resumed_countsOnFromTheResume", () => {
  const paused = answer(started, {
    version: 2,
    isRunning: false,
    remainingMs: 6900,
    receivedAtMs: 3600,
  });
  const resumed = answer(paused, {
    version: 3,
    isRunning: true,
    remainingMs: 6900,
    receivedAtMs: 20_000,
  });

  expect(readMainClock(resumed, 21_000)?.remainingMs).toBe(5900);
});

test("readMainClock_partOfAMillisecondLeft_isNotTimeUp", () => {
  expect(readMainClock(started, 10_499.5)).toEqual({
    remainingMs: 1,
    isRunning: true,
    isTimeUp: false,
  });
});

test.each([10_500, 99_000])(
  "readMainClock_atOrPastZero%i_isTimeUpAndStopped",
  (nowMs) => {
    expect(readMainClock(started, nowMs)).toEqual({
      remainingMs: 0,
      isRunning: false,
      isTimeUp: true,
    });
  },
);

test("readMainClock_readBeforeTheArrival_addsNoTime", () => {
  expect(readMainClock(started, 499)?.remainingMs).toBe(10_000);
});

test("readMainClock_nothingHeld_isUndefined", () => {
  expect(readMainClock(unloadedGame, 0)).toBeUndefined();
});

test.each<[GameStatus, boolean, number, boolean]>([
  ["FIGHTING", true, 0, true],
  ["FIGHTING", true, 1, false],
  ["FIGHTING", false, 0, false],
  ["TIME_UP", true, 0, false],
])(
  "needsTimeUpRead_%sRunning%sWith%iMs_is%s",
  (status, isRunning, remainingMs, expected) => {
    const live = applyEvent(unloadedGame, {
      kind: "loaded",
      game: aGame({ status, mainClock: { isRunning, remainingMs } }),
      receivedAtMs: 0,
    });

    expect(needsTimeUpRead(live, readMainClock(live, 0))).toBe(expected);
  },
);

test.each([
  { remainingMs: 180_000, minutes: 3, seconds: 0 },
  { remainingMs: 60_001, minutes: 1, seconds: 1 },
  { remainingMs: 1, minutes: 0, seconds: 1 },
  { remainingMs: 0, minutes: 0, seconds: 0 },
])(
  "toMinutesAndSeconds_$remainingMs_ms_roundsUpToTheSecond",
  ({ remainingMs, minutes, seconds }) => {
    expect(toMinutesAndSeconds(remainingMs)).toEqual({ minutes, seconds });
  },
);

const { nearEndMs } = defaultSettings;

test("isNearEnd_whileTheBoutIsOpen_warnsFromTheSettingDown", () => {
  expect(isNearEnd("FIGHTING", 15_001, nearEndMs)).toBe(false);
  expect(isNearEnd("FIGHTING", 15_000, nearEndMs)).toBe(true);
  expect(isNearEnd("TIME_UP", 0, nearEndMs)).toBe(true);
});

test("isNearEnd_onceDecided_noLongerWarns", () => {
  expect(isNearEnd("APPROVED", 0, nearEndMs)).toBe(false);
});

test.each([
  { typed: ["1", "30"], timeMs: 90_000 },
  { typed: ["٠", "٠٥"], timeMs: 5000 },
  { typed: ["2", " "], timeMs: undefined },
  { typed: ["2", ""], timeMs: undefined },
  { typed: ["", "48"], timeMs: undefined },
  { typed: ["0", "0"], timeMs: undefined },
  { typed: ["", ""], timeMs: undefined },
  { typed: ["1", "60"], timeMs: undefined },
  { typed: ["60", "0"], timeMs: undefined },
  { typed: ["1.5", "0"], timeMs: undefined },
  { typed: ["0", "-5"], timeMs: undefined },
])(
  "readTime_$typed_is_$timeMs",
  ({ typed: [minutes = "", seconds = ""], timeMs }) => {
    expect(readTime(minutes, seconds)).toBe(timeMs);
  },
);
