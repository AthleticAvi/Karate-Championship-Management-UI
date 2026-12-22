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

// The view and the stream are public, so they are read without credentials. Writing the settings
// needs the signed-in user's client.
const gamePath = "/api/v1/kumite-games/{gameId}";
const settingsPath = "/api/v1/kumite-games/{gameId}/settings";
const changesPath =
  "/api/v1/kumite-games/{gameId}/changes" satisfies keyof paths;

type Schemas = components["schemas"];

export async function getGame(
  client: ApiClient,
  gameId: string,
  signal: AbortSignal,
): Promise<GameLookup> {
  const view = await readView(client, gameId, signal);
  return view === undefined
    ? { kind: "notFound" }
    : { kind: "found", game: toGame(view) };
}

export type GameWithSettings = {
  readonly game: Game;
  /**
   * Changes the game's duration and sends every other setting back as this read gave it. It is
   * `refused` when the game changed since, or the backend takes no settings for it any more.
   */
  readonly writeDuration: (durationMs: number) => Promise<"saved" | "refused">;
};

/** The game, with the write of its settings tied to the version read. Absent for no such game. */
export async function getGameWithSettings(
  client: ApiClient,
  gameId: string,
): Promise<GameWithSettings | undefined> {
  const view = await readView(client, gameId);
  return view === undefined
    ? undefined
    : {
        game: toGame(view),
        writeDuration: (durationMs) => putSettings(client, view, durationMs),
      };
}

async function readView(
  client: ApiClient,
  gameId: string,
  signal?: AbortSignal,
): Promise<Schemas["KumiteGameResponse_Public"] | undefined> {
  const { data, response } = await client.GET(gamePath, {
    params: { path: { gameId } },
    signal: signal ?? null,
    // A body the browser kept holds an old clock with its old server time.
    cache: "no-store",
  });
  if (data !== undefined) {
    return data;
  }
  if (response.status === 404) {
    return undefined;
  }
  throw unexpectedAnswer(gamePath, response);
}

async function putSettings(
  client: ApiClient,
  { id, version, settings }: Schemas["KumiteGameResponse_Public"],
  durationMs: number,
): Promise<"saved" | "refused"> {
  // Named one by one: the request takes no other field, and what configuration gave the game
  // (the pause delay limit, the panel limit, the rulebook version) is not among them.
  const { response } = await client.PUT(settingsPath, {
    params: { path: { gameId: id } },
    body: {
      durationMs,
      durationsOfferedMs: settings.durationsOfferedMs,
      pointValues: settings.pointValues,
      leadToWin: settings.leadToWin,
      finalWindowMs: settings.finalWindowMs,
      lateScoreWindowMs: settings.lateScoreWindowMs,
      chuiLimit: settings.chuiLimit,
      roundRobinForfeitPoints: settings.roundRobinForfeitPoints,
      addTimeStepsMs: settings.addTimeStepsMs,
      medicalTimeMs: settings.medicalTimeMs,
      timeShownToleranceMs: settings.timeShownToleranceMs,
      expectedVersion: version,
    },
  });
  if (response.ok) {
    return "saved";
  }
  switch (response.status) {
    case 400:
    case 404:
    case 409:
      return "refused";
    default:
      throw unexpectedAnswer(settingsPath, response, "PUT");
  }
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
    addTimeStepsMs: game.settings.addTimeStepsMs,
    durations: {
      durationMs: game.settings.durationMs,
      offeredMs: game.settings.durationsOfferedMs,
    },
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
