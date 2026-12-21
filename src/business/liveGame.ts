import type { Game, GameAction, GameChange } from "./game.ts";

// What a window knows of the game it follows, and what each answer from the backend does to it.

export type Connection = "connecting" | "live" | "interrupted" | "notFound";

export type HeldGame = {
  readonly game: Game;
  /** When the answer arrived, on the client's monotonic clock: the main clock counts from here. */
  readonly receivedAtMs: number;
};

export type LiveGame = {
  readonly connection: Connection;
  readonly held: HeldGame | undefined;
  /**
   * The last action that happened while the window watched. Each `entryId` appears here once, so
   * an animation keyed by it plays once. What was on record at the first load never appears.
   */
  readonly latestAction: GameAction | undefined;
  readonly seenEntryIds: ReadonlySet<string>;
  /** The version of the newest change received, which a reload may have overtaken. */
  readonly changedVersion: number;
};

export type LiveGameEvent =
  | {
      readonly kind: "loaded";
      readonly game: Game;
      readonly receivedAtMs: number;
    }
  | {
      readonly kind: "changed";
      readonly change: GameChange;
      readonly receivedAtMs: number;
    }
  | { readonly kind: "connected" }
  | { readonly kind: "interrupted" }
  | { readonly kind: "notFound" };

export const unloadedGame: LiveGame = {
  connection: "connecting",
  held: undefined,
  latestAction: undefined,
  seenEntryIds: new Set(),
  changedVersion: 0,
};

export function applyEvent(live: LiveGame, event: LiveGameEvent): LiveGame {
  switch (event.kind) {
    case "loaded":
      return holdLatest(live, event);
    case "changed":
      return applyChange(live, event.change, event.receivedAtMs);
    case "connected":
      return withConnection(live, "live");
    case "interrupted":
      return withConnection(live, "interrupted");
    case "notFound":
      return withConnection(live, "notFound");
  }
}

/** Whether a change between the held game and this one never arrived. */
export function hasGap(live: LiveGame, change: GameChange): boolean {
  return (
    live.held !== undefined && change.game.version > live.held.game.version + 1
  );
}

function applyChange(
  live: LiveGame,
  { game, action }: GameChange,
  receivedAtMs: number,
): LiveGame {
  if (game.version < live.changedVersion) {
    return live;
  }
  // Older than the held game but not than the last change: a reload overtook it, so only its
  // action is news.
  const next = {
    ...holdLatest(live, { game, receivedAtMs }),
    changedVersion: game.version,
  };
  if (action === undefined || next.seenEntryIds.has(action.entryId)) {
    return next;
  }
  return {
    ...next,
    latestAction: action,
    seenEntryIds: new Set([...next.seenEntryIds, action.entryId]),
  };
}

function holdLatest(
  live: LiveGame,
  { game, receivedAtMs }: HeldGame,
): LiveGame {
  if (live.held === undefined) {
    return {
      ...live,
      held: { game, receivedAtMs },
      seenEntryIds: new Set(game.entryIds),
    };
  }
  // A reload does not mark its entries as seen: the change that names one may still be on its way.
  return isLater(game, live.held.game)
    ? { ...live, held: { game, receivedAtMs } }
    : live;
}

// The same version read later can still differ: a clock that passed zero, a renamed athlete.
function isLater(game: Game, held: Game): boolean {
  return (
    game.version > held.version ||
    (game.version === held.version && game.serverTimeMs > held.serverTimeMs)
  );
}

function withConnection(live: LiveGame, connection: Connection): LiveGame {
  return live.connection === connection ? live : { ...live, connection };
}
