import type { LiveGame } from "../business/liveGame.ts";
import { readMainClock, type MainClock } from "../business/mainClock.ts";
import { createStore, type ReadableStore } from "./store.ts";

/** The browser's frames, and the monotonic clock the live game's answers are stamped with. */
export type Frames = {
  readonly nowMs: () => number;
  readonly requestFrame: (callback: () => void) => number;
  readonly cancelFrame: (frame: number) => void;
};

/** `undefined` until the game is loaded. */
export type MainClockStore = ReadableStore<MainClock | undefined> & {
  readonly close: () => void;
};

/** Counts the live game's main clock down, once per frame while it runs and never otherwise. */
export function createMainClockStore(
  liveGame: ReadableStore<LiveGame>,
  frames: Frames,
): MainClockStore {
  const { subscribe, getSnapshot, set } = createStore(read());
  let frame: number | undefined;

  function read(): MainClock | undefined {
    return readMainClock(liveGame.getSnapshot(), frames.nowMs());
  }

  function update(): void {
    const next = read();
    if (!isSameClock(next, getSnapshot())) {
      set(next);
    }
    if (next?.isRunning === true) {
      frame ??= frames.requestFrame(() => {
        frame = undefined;
        update();
      });
    }
  }

  const unsubscribe = liveGame.subscribe(update);
  update();

  return {
    subscribe,
    getSnapshot,
    close: () => {
      unsubscribe();
      if (frame !== undefined) {
        frames.cancelFrame(frame);
      }
    },
  };
}

function isSameClock(
  one: MainClock | undefined,
  other: MainClock | undefined,
): boolean {
  return (
    one?.remainingMs === other?.remainingMs &&
    one?.isRunning === other?.isRunning
  );
}
