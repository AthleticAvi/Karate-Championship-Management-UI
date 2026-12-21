import { expect, test } from "vitest";
import { followGame, type ChangeListener } from "./followGame.ts";
import type { Game, GameLookup } from "./game.ts";
import { aChange, aGame, aScore } from "./gameFixture.ts";
import { applyEvent, unloadedGame, type LiveGame } from "./liveGame.ts";

type Load = {
  readonly gameId: string;
  readonly signal: AbortSignal;
  readonly answer: (lookup: GameLookup) => void;
  readonly fail: (error: Error) => void;
};

type Stream = {
  readonly gameId: string;
  readonly listener: ChangeListener;
  readonly isOpen: () => boolean;
};

// The backend, the store and the retry delay, each answered when the test chooses.
function follow(onDispatch: () => void = () => undefined) {
  const loads: Load[] = [];
  const streams: Stream[] = [];
  const retries = new Set<() => void>();
  const errors: unknown[] = [];
  let live: LiveGame = unloadedGame;
  const follower = followGame("game-1", {
    loadGame: (gameId, signal) =>
      new Promise((answer, fail) => {
        loads.push({ gameId, signal, answer, fail });
      }),
    openChanges: (gameId, listener) => {
      let isOpen = true;
      streams.push({ gameId, listener, isOpen: () => isOpen });
      return () => {
        isOpen = false;
      };
    },
    store: {
      getSnapshot: () => live,
      dispatch: (event) => {
        live = applyEvent(live, event);
        onDispatch();
      },
    },
    nowMs: () => 0,
    scheduleRetry: (task) => {
      retries.add(task);
      return () => {
        retries.delete(task);
      };
    },
    reportError: (error) => {
      errors.push(error);
    },
  });
  return { follower, loads, streams, retries, errors, live: () => live };
}

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`Nothing at ${String(index)} of ${String(items.length)}`);
  }
  return item;
}

// A new task starts once every promise already settled has run its callbacks.
function settled(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve);
  });
}

async function answerWith(load: Load, game: Game): Promise<void> {
  load.answer({ kind: "found", game });
  await settled();
}

async function followFrom(game: Game) {
  const following = follow();
  await answerWith(at(following.loads, 0), game);
  const { listener } = at(following.streams, 0);
  listener.opened();
  return { ...following, listener };
}

test("followGame_started_loadsTheGameBeforeItOpensTheStream", async () => {
  const { loads, streams, live } = follow();
  expect(loads.map(({ gameId }) => gameId)).toEqual(["game-1"]);
  expect(streams).toHaveLength(0);

  await answerWith(at(loads, 0), aGame({ version: 4 }));

  expect(live().held?.game.version).toBe(4);
  expect(streams.map(({ gameId }) => gameId)).toEqual(["game-1"]);
});

test("followGame_streamOpensFirst_isLiveWithoutAReload", async () => {
  const { loads, live } = await followFrom(aGame());

  expect(live().connection).toBe("live");
  expect(loads).toHaveLength(1);
});

test("followGame_nextChange_isAppliedWithoutAReload", async () => {
  const { listener, loads, live } = await followFrom(aGame({ version: 4 }));

  listener.changed(aChange(5, aScore("a")));

  expect(live().held?.game.version).toBe(5);
  expect(live().latestAction).toEqual(aScore("a"));
  expect(loads).toHaveLength(1);
});

test("followGame_gap_appliesTheChangeAndReloads", async () => {
  const { listener, loads, live } = await followFrom(aGame({ version: 4 }));

  listener.changed(aChange(6));
  expect(live().held?.game.version).toBe(6);
  expect(loads).toHaveLength(2);
  await answerWith(at(loads, 1), aGame({ version: 7 }));

  expect(live().held?.game.version).toBe(7);
});

test("followGame_droppedAndOpenedAgain_reloadsOnTheSameStream", async () => {
  const { listener, loads, streams, live } = await followFrom(aGame());

  listener.dropped();
  expect(live().connection).toBe("interrupted");
  expect(loads).toHaveLength(1);
  listener.opened();

  expect(live().connection).toBe("live");
  expect(loads).toHaveLength(2);
  expect(streams).toHaveLength(1);
});

test("followGame_streamRefused_connectsAgainAfterTheDelay", async () => {
  const { listener, loads, streams, retries, errors, live } =
    await followFrom(aGame());

  listener.failed();
  expect(live().connection).toBe("interrupted");
  expect(errors).toHaveLength(1);
  expect(at(streams, 0).isOpen()).toBe(false);
  expect(loads).toHaveLength(1);
  at([...retries], 0)();
  await answerWith(at(loads, 1), aGame({ version: 2 }));

  expect(live().held?.game.version).toBe(2);
  expect(streams).toHaveLength(2);
  expect(at(streams, 1).isOpen()).toBe(true);
});

test("followGame_loadFails_reportsItAndConnectsAgainAfterTheDelay", async () => {
  const { loads, streams, retries, errors, live } = follow();
  const failure = new Error("answered 500");

  at(loads, 0).fail(failure);
  await settled();
  expect(errors).toEqual([failure]);
  expect(live().connection).toBe("interrupted");
  expect(streams).toHaveLength(0);
  at([...retries], 0)();

  expect(loads).toHaveLength(2);
});

test("followGame_twoReloadsFail_connectsAgainOnce", async () => {
  const { follower, loads, retries } = await followFrom(aGame());
  follower.reload();
  follower.reload();

  at(loads, 1).fail(new Error("first"));
  at(loads, 2).fail(new Error("second"));
  await settled();

  expect(retries.size).toBe(1);
});

test("followGame_gameNotFound_stopsFollowing", async () => {
  const { follower, loads, streams, retries, live } = follow();

  at(loads, 0).answer({ kind: "notFound" });
  await settled();
  follower.reload();

  expect(live().connection).toBe("notFound");
  expect(streams).toHaveLength(0);
  expect(retries.size).toBe(0);
  expect(loads).toHaveLength(1);
});

test("reload_whileFollowing_loadsTheGameAgain", async () => {
  const { follower, loads, live } = await followFrom(aGame({ version: 4 }));

  follower.reload();
  await answerWith(at(loads, 1), aGame({ version: 5 }));

  expect(live().held?.game.version).toBe(5);
});

test("stop_whileFollowing_closesTheStreamAndIgnoresALateAnswer", async () => {
  const { follower, loads, streams, live } = await followFrom(
    aGame({ version: 4 }),
  );
  follower.reload();

  follower.stop();
  expect(at(streams, 0).isOpen()).toBe(false);
  expect(at(loads, 1).signal.aborted).toBe(true);
  await answerWith(at(loads, 1), aGame({ version: 5 }));

  expect(live().held?.game.version).toBe(4);
});

test("stop_beforeTheFirstAnswer_opensNoStreamAndReportsNothing", async () => {
  const { follower, loads, streams, retries, errors } = follow();

  follower.stop();
  at(loads, 0).fail(new Error("aborted"));
  await settled();

  expect(streams).toHaveLength(0);
  expect(errors).toHaveLength(0);
  expect(retries.size).toBe(0);
});

test("stop_asSoonAsTheGameLoads_opensNoStream", async () => {
  const following = follow(() => {
    // A window that closes on what it was just told, before the stream opens.
    queueMicrotask(following.follower.stop);
  });

  await answerWith(at(following.loads, 0), aGame());

  expect(following.streams.filter(({ isOpen }) => isOpen())).toHaveLength(0);
});

test("stop_whileWaitingToConnectAgain_cancelsTheRetry", async () => {
  const { follower, listener, retries } = await followFrom(aGame());
  listener.failed();
  expect(retries.size).toBe(1);

  follower.stop();

  expect(retries.size).toBe(0);
});
