import type { LiveGame } from "./liveGame.ts";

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
