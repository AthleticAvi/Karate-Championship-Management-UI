import {
  applyEvent,
  unloadedGame,
  type LiveGame,
  type LiveGameEvent,
} from "../business/liveGame.ts";
import { createStore, type ReadableStore } from "./store.ts";

export type LiveGameStore = ReadableStore<LiveGame> & {
  readonly dispatch: (event: LiveGameEvent) => void;
};

export function createLiveGameStore(): LiveGameStore {
  const { subscribe, getSnapshot, set } = createStore(unloadedGame);
  return {
    subscribe,
    getSnapshot,
    dispatch: (event) => {
      set(applyEvent(getSnapshot(), event));
    },
  };
}
