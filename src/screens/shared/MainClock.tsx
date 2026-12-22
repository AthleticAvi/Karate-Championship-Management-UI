import { useSyncExternalStore } from "react";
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
  readonly settings: Settings;
};

/** The digits of the main clock. The store changes every frame, so nothing else reads it. */
export function MainClock({
  clock,
  status,
  settings: { nearEndMs, digits },
}: MainClockProps) {
  const now = useSyncExternalStore(clock.subscribe, clock.getSnapshot);
  if (now === undefined) {
    return null;
  }
  const { minutes, seconds } = toMinutesAndSeconds(now.remainingMs);
  return (
    <div
      className={classes.digits}
      role="timer"
      data-near-end={isNearEnd(status, now.remainingMs, nearEndMs)}
    >
      {/* Isolated, or Eastern Arabic digits put the seconds before the minutes. */}
      <bdi>{formatNumber(minutes, digits)}</bdi>
      <span className={classes.colon}>:</span>
      <bdi>{formatNumber(seconds, digits, 2)}</bdi>
    </div>
  );
}
