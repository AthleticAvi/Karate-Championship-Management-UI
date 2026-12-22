import type { Cues, CueTiming } from "../business/cues.ts";
import { createCueStore, type CueClock } from "../data/cueStore.ts";
import { createStore, type ReadableStore } from "../data/store.ts";
import type { OpenedGame } from "./liveGame.ts";

type FollowedGame = Pick<OpenedGame, "game" | "mainClock" | "close">;

export type DisplayedGame = FollowedGame & {
  readonly gameId: string;
  /** What the display animates. Only this window has it, so a thumbnail stays still. */
  readonly cues: ReadableStore<Cues>;
};

export type DisplayedGamePorts = {
  readonly openGame: (gameId: string) => FollowedGame;
  /** Hears each game chosen for the display, until the returned function stops it. */
  readonly listenForChosenGame: (
    choose: (gameId: string) => void,
  ) => () => void;
  readonly cueClock: CueClock;
  readonly cueTiming: CueTiming;
  /** Shown until another is chosen. */
  readonly firstGameId: string | undefined;
};

/**
 * The game the display shows: it follows one game at a time, and only while something reads the
 * store. The first subscriber opens the connection and the last one to leave closes it.
 */
export function createDisplayedGame({
  openGame,
  listenForChosenGame,
  cueClock,
  cueTiming,
  firstGameId,
}: DisplayedGamePorts): ReadableStore<DisplayedGame | undefined> {
  const { subscribe, getSnapshot, set } = createStore<
    DisplayedGame | undefined
  >(undefined);
  let subscriberCount = 0;
  let stopListening: (() => void) | undefined;

  function show(gameId: string): void {
    const previous = getSnapshot();
    if (previous?.gameId !== gameId) {
      const opened = openGame(gameId);
      const cues = createCueStore(opened.game, cueClock, cueTiming);
      set({
        gameId,
        ...opened,
        cues,
        close: () => {
          cues.close();
          opened.close();
        },
      });
      previous?.close();
    }
  }

  function start(): void {
    if (firstGameId !== undefined) {
      show(firstGameId);
    }
    stopListening = listenForChosenGame(show);
  }

  function stop(): void {
    stopListening?.();
    getSnapshot()?.close();
    set(undefined);
  }

  return {
    getSnapshot,
    subscribe: (listener) => {
      const unsubscribe = subscribe(listener);
      subscriberCount += 1;
      if (subscriberCount === 1) {
        start();
      }
      return () => {
        unsubscribe();
        subscriberCount -= 1;
        if (subscriberCount === 0) {
          stop();
        }
      };
    },
  };
}
