import { createStore, type ReadableStore } from "../data/store.ts";
import type { OpenedGame } from "./liveGame.ts";

type FollowedGame = Pick<OpenedGame, "game" | "mainClock" | "close">;

export type DisplayedGame = FollowedGame & { readonly gameId: string };

export type DisplayedGamePorts = {
  readonly openGame: (gameId: string) => FollowedGame;
  /** Hears each game chosen for the display, until the returned function stops it. */
  readonly listenForChosenGame: (
    choose: (gameId: string) => void,
  ) => () => void;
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
      set({ gameId, ...openGame(gameId) });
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
