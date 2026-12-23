import { useState, useSyncExternalStore } from "react";
import type { GameStatus } from "../../business/game.ts";
import {
  isNearEnd,
  toMinutesAndSeconds,
  type MainClock as Clock,
} from "../../business/mainClock.ts";
import type { Settings } from "../../business/settings.ts";
import type { ReadableStore } from "../../data/store.ts";
import { formatNumber } from "./digits.ts";
import classes from "./MainClock.module.css";

type MainClockProps = {
  readonly clock: ReadableStore<Clock | undefined>;
  readonly status: GameStatus;
  /** Whether it beats as the end comes near and as the time is up. */
  readonly isAnimated?: boolean;
  readonly settings: Settings;
};

/** The digits of the main clock. The store changes every frame, so nothing else reads it. */
export function MainClock({
  clock,
  status,
  isAnimated = false,
  settings: { nearEndMs, digits },
}: MainClockProps) {
  const now = useSyncExternalStore(clock.subscribe, clock.getSnapshot);
  const phase = now && phaseOf(status, now, nearEndMs);
  const isRunning = now?.isRunning === true;
  const [seen, setSeen] = useState({ phase, isRunning, isNew: false });
  // News only when the clock ran into it here. A reload finds it begun, and a bout reopened or a
  // time put right only goes back to it.
  if (seen.phase !== phase || seen.isRunning !== isRunning) {
    setSeen({
      phase,
      isRunning,
      isNew: seen.phase === phase ? seen.isNew : seen.isRunning,
    });
  }
  if (now === undefined) {
    return null;
  }
  const { minutes, seconds } = toMinutesAndSeconds(now.remainingMs);
  return (
    <div
      className={classes.digits}
      role="timer"
      data-long={minutes > 9}
      data-near-end={phase !== "calm"}
      data-new={isAnimated && seen.isNew ? phase : undefined}
    >
      {/* Isolated, or Eastern Arabic digits put the seconds before the minutes. */}
      <bdi>{formatNumber(minutes, digits)}</bdi>
      <span className={classes.colon}>:</span>
      <bdi>{formatNumber(seconds, digits, 2)}</bdi>
    </div>
  );
}

type Phase = "calm" | "nearEnd" | "timeUp";

function phaseOf(status: GameStatus, now: Clock, nearEndMs: number): Phase {
  if (!isNearEnd(status, now.remainingMs, nearEndMs)) {
    return "calm";
  }
  return now.isTimeUp ? "timeUp" : "nearEnd";
}
