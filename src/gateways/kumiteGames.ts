import type { ChangeListener } from "../business/followGame.ts";
import type {
  Game,
  GameChange,
  GameLookup,
  Result,
  Side,
} from "../business/game.ts";
import { unexpectedAnswer, type ApiClient } from "./apiClient.ts";
import type { components, paths } from "./apiSchema.ts";

// Both endpoints are public: no credentials are sent.
const gamePath = "/api/v1/kumite-games/{gameId}";
const changesPath =
  "/api/v1/kumite-games/{gameId}/changes" satisfies keyof paths;

type Schemas = components["schemas"];

export async function getGame(
  client: ApiClient,
  gameId: string,
  signal: AbortSignal,
): Promise<GameLookup> {
  const { data, response } = await client.GET(gamePath, {
    params: { path: { gameId } },
    signal,
    // A body the browser kept holds an old clock with its old server time.
    cache: "no-store",
  });
  if (data !== undefined) {
    return { kind: "found", game: toGame(data) };
  }
  if (response.status === 404) {
    return { kind: "notFound" };
  }
  throw unexpectedAnswer(gamePath, response);
}

/** Opens the game's stream and returns the function that closes it. */
export function openGameChanges(
  gameId: string,
  listener: ChangeListener,
): () => void {
  const source = new EventSource(
    changesPath.replace("{gameId}", encodeURIComponent(gameId)),
  );
  source.addEventListener("open", listener.opened);
  source.addEventListener("message", (event: MessageEvent<string>) => {
    listener.changed(
      toChange(JSON.parse(event.data) as Schemas["GameChangeResponse_Public"]),
    );
  });
  source.addEventListener("error", () => {
    // CONNECTING: the browser is already opening it again. CLOSED: it has given up.
    if (source.readyState === EventSource.CLOSED) {
      listener.failed();
    } else {
      listener.dropped();
    }
  });
  return () => {
    source.close();
  };
}

function toChange({
  game,
  lastAction,
}: Schemas["GameChangeResponse_Public"]): GameChange {
  return {
    game: toGame(game),
    action:
      lastAction === null
        ? undefined
        : { kind: lastAction.kind, entryId: lastAction.entryId },
  };
}

export function toGame(game: Schemas["KumiteGameResponse_Public"]): Game {
  return {
    id: game.id,
    version: game.version,
    serverTimeMs: Date.parse(game.serverTime),
    status: game.status,
    format: game.format,
    isMedalGame: game.medalGame,
    isExtraGame: game.extraGame,
    chuiLimit: game.settings.chuiLimit,
    mainClock: {
      isRunning: game.mainClock.running,
      remainingMs: game.mainClock.remainingMs,
    },
    aka: toSide(game.aka),
    ao: toSide(game.ao),
    clockActions: game.clockActions.map(({ meta, timer, action }) => ({
      entryId: meta.id,
      timer,
      action,
    })),
    senshuRecords: game.senshuRecords.map((record) => ({
      ...toRecorded(record),
      side: record.side,
      change: record.kind,
      isCancelled: record.cancelled,
    })),
    statusChanges: game.statusChanges.map(({ meta, kind }) => ({
      entryId: meta.id,
      kind,
    })),
    result: toResult(game.currentResult),
    suggestedResult: toResult(game.suggestedResult),
    panel: game.panel.map(({ referee, role }) => ({
      referee: { id: referee.id, name: referee.name ?? undefined },
      role,
    })),
    entryIds: [
      ...game.aka.scores,
      ...game.aka.penalties,
      ...game.ao.scores,
      ...game.ao.penalties,
      ...game.clockActions,
      ...game.senshuRecords,
      ...game.assignments,
      ...game.amendments,
      ...game.results,
      ...game.statusChanges,
    ].map(({ meta }) => meta.id),
  };
}

function toSide(side: Schemas["SideResponse_Public"]): Side {
  return {
    athlete:
      side.athlete === null
        ? undefined
        : { id: side.athlete.id, name: side.athlete.name ?? undefined },
    total: side.total,
    hasSenshu: side.senshu,
    chuiCount: side.chuiCount,
    hansokuChuiCount: side.hansokuChuiCount,
    hansokuCount: side.hansokuCount,
    shikkakuCount: side.shikkakuCount,
    isDisqualified: side.disqualified,
    scores: side.scores.map((score) => ({
      ...toRecorded(score),
      level: score.level,
      isCancelled: score.cancelled,
    })),
    penalties: side.penalties.map((penalty) => ({
      ...toRecorded(penalty),
      level: penalty.level,
      isCancelled: penalty.cancelled,
    })),
  };
}

function toRecorded({
  meta,
  clockRemainingMs,
}: Pick<Schemas["ScoreResponse_Public"], "meta" | "clockRemainingMs">) {
  return {
    entryId: meta.id,
    order: meta.order,
    clockRemainingMs: clockRemainingMs ?? undefined,
  };
}

function toResult(
  result: Schemas["SuggestedResultResponse_Public"] | null,
): Result | undefined {
  return result === null
    ? undefined
    : {
        outcome: result.outcome,
        winner: result.winner ?? undefined,
        reason: result.reason,
        isBothDisqualified: result.bothDisqualified,
      };
}
