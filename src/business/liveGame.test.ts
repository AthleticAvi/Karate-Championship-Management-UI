import { expect, test } from "vitest";
import type { Game, GameChange } from "./game.ts";
import { aChange, aGame, aScore } from "./gameFixture.ts";
import {
  applyEvent,
  hasGap,
  unloadedGame,
  type LiveGame,
  type LiveGameEvent,
} from "./liveGame.ts";

function loaded(game: Game, receivedAtMs = 0): LiveGameEvent {
  return { kind: "loaded", game, receivedAtMs };
}

function changed(change: GameChange, receivedAtMs = 0): LiveGameEvent {
  return { kind: "changed", change, receivedAtMs };
}

function after(...events: readonly LiveGameEvent[]): LiveGame {
  return events.reduce(applyEvent, unloadedGame);
}

test("applyEvent_firstLoad_holdsTheGameAndWhenItArrived", () => {
  const live = after(loaded(aGame({ version: 4 }), 250));

  expect(live.held).toEqual({ game: aGame({ version: 4 }), receivedAtMs: 250 });
});

test("applyEvent_higherVersion_replacesTheGame", () => {
  const live = after(loaded(aGame({ version: 4 })), changed(aChange(5), 90));

  expect(live.held).toEqual({ game: aGame({ version: 5 }), receivedAtMs: 90 });
});

test("applyEvent_olderChangeAfterNewer_keepsTheNewerGameAndAction", () => {
  const before = after(
    loaded(aGame({ version: 4 })),
    changed(aChange(6, aScore("newer"))),
  );

  const live = applyEvent(before, changed(aChange(5, aScore("older"))));

  expect(live).toBe(before);
});

test("applyEvent_olderReloadAfterNewerChange_keepsTheNewerGame", () => {
  const before = after(loaded(aGame({ version: 4 })), changed(aChange(6)));

  const live = applyEvent(before, loaded(aGame({ version: 5 })));

  expect(live).toBe(before);
});

test("applyEvent_sameVersionReadLater_takesWhatTheBackendDerivedSince", () => {
  const live = after(
    loaded(aGame({ serverTimeMs: 1000, status: "FIGHTING" }), 10),
    loaded(aGame({ serverTimeMs: 2000, status: "TIME_UP" }), 1010),
  );

  expect(live.held).toEqual({
    game: aGame({ serverTimeMs: 2000, status: "TIME_UP" }),
    receivedAtMs: 1010,
  });
});

test("applyEvent_sameVersionReadEarlier_isIgnored", () => {
  const before = after(loaded(aGame({ serverTimeMs: 2000 }), 10));

  const live = applyEvent(before, loaded(aGame({ serverTimeMs: 1000 }), 20));

  expect(live).toBe(before);
});

test("applyEvent_newAction_becomesTheLatestAction", () => {
  const live = after(
    loaded(aGame({ version: 1 })),
    changed(aChange(2, aScore("a"))),
  );

  expect(live.latestAction).toEqual(aScore("a"));
});

test("applyEvent_entryIdSeenTwice_doesNotRaiseItsActionAgain", () => {
  const before = after(
    loaded(aGame({ version: 1 })),
    changed(aChange(2, aScore("a"))),
    changed(aChange(3, aScore("b"))),
  );

  const live = applyEvent(before, changed(aChange(4, aScore("a"))));

  expect(live.held?.game.version).toBe(4);
  expect(live.latestAction).toBe(before.latestAction);
});

test("applyEvent_actionOnRecordAtTheFirstLoad_isNotRaised", () => {
  const live = after(
    loaded(aGame({ version: 3, entryIds: ["old"] })),
    changed(aChange(3, aScore("old"))),
  );

  expect(live.latestAction).toBeUndefined();
});

test("applyEvent_reloadArrivesBeforeTheChangeItHolds_stillRaisesTheAction", () => {
  const live = after(
    loaded(aGame({ version: 1 })),
    loaded(aGame({ version: 2, entryIds: ["a"], serverTimeMs: 50 })),
    changed(aChange(2, aScore("a"))),
  );

  expect(live.latestAction).toEqual(aScore("a"));
  expect(live.held?.game.serverTimeMs).toBe(50);
});

test("applyEvent_reloadOvertakesTwoChanges_raisesBothActionsInOrder", () => {
  const overtaken = after(
    loaded(aGame({ version: 4 })),
    loaded(aGame({ version: 6, entryIds: ["a", "b"] })),
    changed(aChange(5, aScore("a"))),
  );
  expect(overtaken.latestAction).toEqual(aScore("a"));
  expect(overtaken.held?.game.version).toBe(6);

  const live = applyEvent(overtaken, changed(aChange(6, aScore("b"))));

  expect(live.latestAction).toEqual(aScore("b"));
});

test("applyEvent_settingsChange_keepsTheLatestAction", () => {
  const live = after(
    loaded(aGame({ version: 1 })),
    changed(aChange(2, aScore("a"))),
    changed(aChange(3)),
  );

  expect(live.held?.game.version).toBe(3);
  expect(live.latestAction).toEqual(aScore("a"));
});

test.each([
  ["connected", "live"],
  ["interrupted", "interrupted"],
  ["notFound", "notFound"],
] as const)(
  "applyEvent_%s_setsTheConnectionAndKeepsTheGame",
  (kind, connection) => {
    const before = after(loaded(aGame()));

    const live = applyEvent(before, { kind });

    expect(live).toEqual({ ...before, connection });
  },
);

test("applyEvent_connectionUnchanged_returnsTheSameState", () => {
  const before = after({ kind: "connected" });

  expect(applyEvent(before, { kind: "connected" })).toBe(before);
});

test.each([
  [4, false],
  [5, false],
  [6, true],
])("hasGap_heldVersion4AndChange%i_is%s", (version, expected) => {
  const live = after(loaded(aGame({ version: 4 })));

  expect(hasGap(live, aChange(version))).toBe(expected);
});

test("hasGap_nothingHeld_isFalse", () => {
  expect(hasGap(unloadedGame, aChange(9))).toBe(false);
});
