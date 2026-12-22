import { followGame, type FollowGamePorts } from "../business/followGame.ts";
import type { Game } from "../business/game.ts";
import type { LiveGame } from "../business/liveGame.ts";
import { needsTimeUpRead, type MainClock } from "../business/mainClock.ts";
import type { CueClock } from "../data/cueStore.ts";
import { createLiveGameStore } from "../data/liveGameStore.ts";
import { createMainClockStore, type Frames } from "../data/mainClockStore.ts";
import type { ReadableStore } from "../data/store.ts";
import type { ApiClient } from "../gateways/apiClient.ts";
import { getGame, openGameChanges } from "../gateways/kumiteGames.ts";

// How long a window waits before it connects again, once the browser itself has given up.
const retryDelayMs = 3000;

const frames: Frames = {
  nowMs: () => performance.now(),
  requestFrame: (callback) => requestAnimationFrame(callback),
  cancelFrame: (frame) => {
    cancelAnimationFrame(frame);
  },
};

/** Times the cues of a game by the clock its answers are stamped with. */
export const cueClock: CueClock = {
  nowMs: frames.nowMs,
  schedule,
};

function schedule(task: () => void, delayMs: number): () => void {
  const timer = setTimeout(task, delayMs);
  return () => {
    clearTimeout(timer);
  };
}

export type OpenedGame = {
  readonly game: ReadableStore<LiveGame>;
  readonly mainClock: ReadableStore<MainClock | undefined>;
  /** Holds an answer that came another way than the load and the stream. */
  readonly hold: (game: Game) => void;
  readonly reload: () => void;
  /** Closes the stream and stops the clock. */
  readonly close: () => void;
};

/**
 * Follows one game until it is closed: the stores a window reads, kept current. `loadGame` reads the
 * game whole, the public view unless the window may see more.
 */
export function openLiveGame(
  client: ApiClient,
  gameId: string,
  loadGame: FollowGamePorts["loadGame"] = (id, signal) =>
    getGame(client, id, signal),
): OpenedGame {
  const game = createLiveGameStore();
  const mainClock = createMainClockStore(game, frames);
  const follower = followGame(gameId, {
    loadGame,
    openChanges: openGameChanges,
    store: game,
    nowMs: frames.nowMs,
    scheduleRetry: (task) => schedule(task, retryDelayMs),
    reportError: (error) => {
      console.error(error);
    },
  });
  const readTimeUp = () => {
    if (needsTimeUpRead(game.getSnapshot(), mainClock.getSnapshot())) {
      follower.reload();
    }
  };
  mainClock.subscribe(readTimeUp);
  // An answer that still reads as fighting at zero changes the game but not the clock.
  game.subscribe(readTimeUp);
  return {
    game,
    mainClock,
    hold: (held) => {
      game.dispatch({
        kind: "loaded",
        game: held,
        receivedAtMs: frames.nowMs(),
      });
    },
    reload: follower.reload,
    close: () => {
      follower.stop();
      mainClock.close();
    },
  };
}
