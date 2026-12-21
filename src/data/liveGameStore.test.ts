import { expect, test } from "vitest";
import { aGame } from "../business/gameFixture.ts";
import { unloadedGame } from "../business/liveGame.ts";
import { createLiveGameStore } from "./liveGameStore.ts";

test("dispatch_eventThatChangesTheGame_givesANewSnapshot", () => {
  const store = createLiveGameStore();
  expect(store.getSnapshot()).toBe(unloadedGame);

  store.dispatch({ kind: "loaded", game: aGame(), receivedAtMs: 5 });

  expect(store.getSnapshot().held).toEqual({ game: aGame(), receivedAtMs: 5 });
  expect(store.getSnapshot()).toBe(store.getSnapshot());
});

test("dispatch_eventThatChangesNothing_notifiesNobody", () => {
  const store = createLiveGameStore();
  store.dispatch({
    kind: "loaded",
    game: aGame({ version: 2 }),
    receivedAtMs: 5,
  });
  let calls = 0;
  store.subscribe(() => {
    calls += 1;
  });

  store.dispatch({
    kind: "loaded",
    game: aGame({ version: 1 }),
    receivedAtMs: 9,
  });

  expect(calls).toBe(0);
});
