import { expect, test } from "vitest";
import { unloadedGame } from "../business/liveGame.ts";
import { createStore } from "../data/store.ts";
import { createDisplayedGame } from "./displayedGame.ts";

// Records what is opened and closed, and lets the test choose a game as the control window does.
function display(firstGameId?: string) {
  const log: string[] = [];
  let choose: ((gameId: string) => void) | undefined;
  const store = createDisplayedGame({
    firstGameId,
    openGame: (gameId) => {
      log.push(`open ${gameId}`);
      return {
        game: createStore(unloadedGame),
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
  return { log, store, choose: (gameId: string) => choose?.(gameId) };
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
