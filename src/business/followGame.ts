import type { GameChange, GameLookup } from "./game.ts";
import { hasGap, type LiveGame, type LiveGameEvent } from "./liveGame.ts";

// Keeps a live game current: load it, then follow its changes, and load it again whenever a change
// may have been missed.

/** What a stream of changes reports. `dropped`: it reopens by itself. `failed`: it does not. */
export type ChangeListener = {
  readonly opened: () => void;
  readonly changed: (change: GameChange) => void;
  readonly dropped: () => void;
  readonly failed: () => void;
};

export type FollowGamePorts = {
  readonly loadGame: (
    gameId: string,
    signal: AbortSignal,
  ) => Promise<GameLookup>;
  /** Opens the stream and returns the function that closes it. */
  readonly openChanges: (
    gameId: string,
    listener: ChangeListener,
  ) => () => void;
  readonly store: {
    readonly getSnapshot: () => LiveGame;
    readonly dispatch: (event: LiveGameEvent) => void;
  };
  /** The client's monotonic clock. */
  readonly nowMs: () => number;
  /** Runs `task` once after the retry delay, unless the returned function cancels it. */
  readonly scheduleRetry: (task: () => void) => () => void;
  readonly reportError: (error: unknown) => void;
};

export type GameFollower = {
  readonly reload: () => void;
  readonly stop: () => void;
};

export function followGame(
  gameId: string,
  ports: FollowGamePorts,
): GameFollower {
  const { store } = ports;
  let cancelRetry: (() => void) | undefined;
  let connection = connect();

  // One load and one stream, until it is aborted. What answers after that is ignored.
  function connect(): AbortController {
    const opening = new AbortController();
    void load(opening).then((isLoaded) => {
      // A listener may have stopped the follower on hearing of the load.
      if (isLoaded && !opening.signal.aborted) {
        follow(opening);
      }
    });
    return opening;
  }

  async function load(current: AbortController): Promise<boolean> {
    const { signal } = current;
    try {
      const lookup = await ports.loadGame(gameId, signal);
      const receivedAtMs = ports.nowMs();
      if (signal.aborted) {
        return false;
      }
      if (lookup.kind === "notFound") {
        current.abort();
        store.dispatch({ kind: "notFound" });
        return false;
      }
      store.dispatch({ kind: "loaded", game: lookup.game, receivedAtMs });
      return true;
    } catch (error) {
      if (!signal.aborted) {
        retryLater(current, error);
      }
      return false;
    }
  }

  function follow(current: AbortController): void {
    let hasOpened = false;
    const close = ports.openChanges(gameId, {
      opened: () => {
        store.dispatch({ kind: "connected" });
        if (hasOpened) {
          void load(current);
        }
        hasOpened = true;
      },
      changed: (change) => {
        const isGap = hasGap(store.getSnapshot(), change);
        store.dispatch({
          kind: "changed",
          change,
          receivedAtMs: ports.nowMs(),
        });
        if (isGap) {
          void load(current);
        }
      },
      dropped: () => {
        store.dispatch({ kind: "interrupted" });
      },
      failed: () => {
        retryLater(
          current,
          new Error(`The stream of changes of game ${gameId} was refused`),
        );
      },
    });
    current.signal.addEventListener("abort", close, { once: true });
  }

  function retryLater(current: AbortController, error: unknown): void {
    current.abort();
    ports.reportError(error);
    store.dispatch({ kind: "interrupted" });
    cancelRetry = ports.scheduleRetry(() => {
      connection = connect();
    });
  }

  return {
    reload: () => {
      if (!connection.signal.aborted) {
        void load(connection);
      }
    },
    stop: () => {
      connection.abort();
      cancelRetry?.();
    },
  };
}
