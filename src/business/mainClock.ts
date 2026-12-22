import type { GameStatus } from "./game.ts";
import type { LiveGame } from "./liveGame.ts";
import { withWesternDigits } from "./typedNumber.ts";

// The main clock as it stands now, counted from the last answer. The backend never ticks.

export type MainClock = {
  /** Whole milliseconds, rounded up, so 0 means the time is up and nothing else. */
  readonly remainingMs: number;
  readonly isRunning: boolean;
  readonly isTimeUp: boolean;
};

/**
 * `nowMs` is read from the same monotonic clock as `receivedAtMs`. Each answer sets the client's
 * offset from server time anew, serverTimeMs - receivedAtMs, so the time run since serverTimeMs is
 * the time since the answer arrived.
 */
export function readMainClock(
  live: LiveGame,
  nowMs: number,
): MainClock | undefined {
  if (live.held === undefined) {
    return undefined;
  }
  const { game, receivedAtMs } = live.held;
  const { isRunning, remainingMs } = game.mainClock;
  const elapsedMs = isRunning ? Math.max(0, nowMs - receivedAtMs) : 0;
  const leftMs = Math.max(0, Math.ceil(remainingMs - elapsedMs));
  return {
    remainingMs: leftMs,
    isRunning: isRunning && leftMs > 0,
    isTimeUp: leftMs === 0,
  };
}

/**
 * Whether the clock ran out here while the held game still reads as running and fighting. The
 * backend pushes no time up: its status and suggested result come from reading the game again. An
 * answer read at the very instant of zero still needs another; one paused at zero never does.
 */
export function needsTimeUpRead(
  live: LiveGame,
  clock: MainClock | undefined,
): boolean {
  const game = live.held?.game;
  return (
    clock?.isTimeUp === true &&
    game?.status === "FIGHTING" &&
    game.mainClock.isRunning
  );
}

/** The time as a clock shows it. Seconds round up, so 0:00 means the time is up, nothing else. */
export function toMinutesAndSeconds(remainingMs: number): {
  readonly minutes: number;
  readonly seconds: number;
} {
  const wholeSeconds = Math.ceil(remainingMs / 1000);
  return {
    minutes: Math.floor(wholeSeconds / 60),
    seconds: wholeSeconds % 60,
  };
}

/** Whether the clock warns that the end is near: only a bout still to be decided has an end. */
export function isNearEnd(
  status: GameStatus,
  remainingMs: number,
  nearEndMs: number,
): boolean {
  return (
    (status === "FIGHTING" || status === "TIME_UP") && remainingMs <= nearEndMs
  );
}

/**
 * The time typed as minutes and seconds, in Western or Arabic digits, or undefined for one no bout
 * has: none left, or an hour and more. A field left empty is no zero: it would shorten the bout.
 */
export function readTime(minutes: string, seconds: string): number | undefined {
  const [wholeMinutes, wholeSeconds] = [minutes, seconds].map(readNumber);
  if (
    wholeMinutes === undefined ||
    wholeSeconds === undefined ||
    wholeMinutes > 59 ||
    wholeSeconds > 59
  ) {
    return undefined;
  }
  const timeMs = (wholeMinutes * 60 + wholeSeconds) * 1000;
  return timeMs > 0 ? timeMs : undefined;
}

function readNumber(typed: string): number | undefined {
  const text = withWesternDigits(typed.trim());
  return /^\d+$/.test(text) ? Number(text) : undefined;
}
