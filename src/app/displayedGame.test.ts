import { expect, test } from "vitest";
import { aGame } from "../business/gameFixture.ts";
import {
  createLiveGameStore,
  type LiveGameStore,
} from "../data/liveGameStore.ts";
import { createStore } from "../data/store.ts";
import { createDisplayedGame } from "./displayedGame.ts";

// Records what is opened and closed, and lets the test choose a game as the control window does.
function display(firstGameId?: string) {
  const log: string[] = [];
  const games = new Map<string, LiveGameStore>();
  let choose: ((gameId: string) => void) | undefined;
  const store = createDisplayedGame({
    firstGameId,
    cueClock: { nowMs: () => 0, schedule: () => () => undefined },
    cueTiming: { bannerMs: 2500, bannerMinMs: 1000 },
    openGame: (gameId) => {
      log.push(`open ${gameId}`);
      const game = createLiveGameStore();
      game.dispatch({ kind: "loaded", game: aGame(), receivedAtMs: 0 });
      games.set(gameId, game);
      return {
        game,
        mainClock: createStore(undefined),
        close: () => log.push(`close ${gameId}`),
      };
    },
    listenForChosenGame: (listener) => {
      log.push("listen");
      choose = listener;
      return () => log.push("stop");
    },
  });
  return {
    log,
    store,
    choose: (gameId: string) => choose?.(gameId),
    /** The clock starts in a game, by the entry given. */
    happen: (gameId: string, version: number, entryId: string) => {
      games.get(gameId)?.dispatch({
        kind: "changed",
        change: {
          game: aGame({
            version,
            mainClock: { isRunning: true, remainingMs: 1000 },
            clockActions: [{ entryId, timer: "MAIN", action: "START" }],
          }),
          action: { kind: "CLOCK_ACTION", entryId },
        },
        receivedAtMs: 0,
      });
    },
  };
}

test("displayedGame_nothingReadsIt_connectsNothing", () => {
  const { log, store } = display("game-1");

  expect(store.getSnapshot()).toBeUndefined();
  expect(log).toEqual([]);
});

test("displayedGame_firstGameGiven_isShownUntilAnotherIsChosen", () => {
  const { log, store, choose } = display("game-1");
  let notified = 0;
  store.subscribe(() => {
    notified += 1;
  });
  expect(store.getSnapshot()?.gameId).toBe("game-1");

  choose("game-2");

  expect(store.getSnapshot()?.gameId).toBe("game-2");
  expect(log).toEqual(["open game-1", "listen", "open game-2", "close game-1"]);
  expect(notified).toBe(2);
});

test("displayedGame_sameGameChosenAgain_keepsItsConnection", () => {
  const { log, store, choose } = display();
  store.subscribe(() => undefined);

  choose("game-1");
  choose("game-1");

  expect(log).toEqual(["listen", "open game-1"]);
});

test("displayedGame_lastReaderLeaves_closesOnlyThen", () => {
  const { log, store, choose } = display();
  const leaveFirst = store.subscribe(() => undefined);
  const leaveLast = store.subscribe(() => undefined);
  choose("game-1");

  leaveFirst();
  expect(log).toEqual(["listen", "open game-1"]);
  leaveLast();

  expect(log).toEqual(["listen", "open game-1", "stop", "close game-1"]);
  expect(store.getSnapshot()).toBeUndefined();
});

test("displayedGame_shown_cuesWhatHappensOnItUntilAnotherIsChosen", () => {
  const { store, choose, happen } = display("game-1");
  store.subscribe(() => undefined);
  const first = store.getSnapshot()?.cues;

  happen("game-1", 2, "hajime");
  expect(first?.getSnapshot().banner?.cue.entryId).toBe("hajime");

  choose("game-2");
  happen("game-1", 3, "again");

  expect(first?.getSnapshot().banner?.cue.entryId).toBe("hajime");
  expect(store.getSnapshot()?.cues.getSnapshot().banner).toBeUndefined();
});
