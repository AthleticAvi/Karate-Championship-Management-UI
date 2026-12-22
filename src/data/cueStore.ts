import {
  followCues,
  nextCueChangeMs,
  noCues,
  settleCues,
  type Cues,
  type CueTiming,
} from "../business/cues.ts";
import type { LiveGame } from "../business/liveGame.ts";
import { createStore, type ReadableStore } from "./store.ts";

export type CueClock = {
  readonly nowMs: () => number;
  /** Runs `task` once after the delay, unless the returned function cancels it. */
  readonly schedule: (task: () => void, delayMs: number) => () => void;
};

export type CueStore = ReadableStore<Cues> & { readonly close: () => void };

/** The cues of a live game, from the changes it makes while this store watches it. */
export function createCueStore(
  liveGame: ReadableStore<LiveGame>,
  { nowMs, schedule }: CueClock,
  timing: CueTiming,
): CueStore {
  const { subscribe, getSnapshot, set } = createStore(noCues);
  let previous = liveGame.getSnapshot();
  let cancel: (() => void) | undefined;

  function hold(cues: Cues): void {
    cancel?.();
    const changeMs = nextCueChangeMs(cues, timing);
    cancel =
      changeMs === undefined
        ? undefined
        : schedule(
            () => {
              hold(settleCues(getSnapshot(), nowMs(), timing));
            },
            Math.max(0, changeMs - nowMs()),
          );
    set(cues);
  }

  const unsubscribe = liveGame.subscribe(() => {
    const next = liveGame.getSnapshot();
    const cues = followCues(getSnapshot(), previous, next, nowMs(), timing);
    previous = next;
    hold(cues);
  });

  return {
    subscribe,
    getSnapshot,
    close: () => {
      unsubscribe();
      cancel?.();
    },
  };
}
