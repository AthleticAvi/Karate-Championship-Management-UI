import type { BoutAction } from "../business/boutAction.ts";
import type { EntryContent } from "../business/boutLog.ts";
import type { GameLookup } from "../business/game.ts";
import type { RecordAnswer } from "../business/recordActions.ts";
import { unexpectedAnswer, type ApiClient } from "./apiClient.ts";
import type { components } from "./apiSchema.ts";
import { toGame } from "./kumiteGames.ts";

// What the scorekeeper records on a game, and the game as only they may see it: with warnings.

type Schemas = components["schemas"];

const fullViewPath = "/api/v1/kumite-games/{gameId}/full-view";

/** The game, and the clock actions the backend made itself when it had stopped mid-bout. */
export type ScoredGameLookup = GameLookup & {
  readonly interruptionIds: readonly string[];
};

export async function getScoredGame(
  client: ApiClient,
  gameId: string,
  signal: AbortSignal,
): Promise<ScoredGameLookup> {
  const { data, response } = await client.GET(fullViewPath, {
    params: { path: { gameId } },
    signal,
    // As for the public view: a kept body holds an old clock.
    cache: "no-store",
  });
  if (data !== undefined) {
    return {
      kind: "found",
      game: toGame(data),
      interruptionIds: data.clockActions
        .filter(({ meta }) => meta.raisedWarnings.includes("CLOCK_INTERRUPTED"))
        .map(({ meta }) => meta.id),
    };
  }
  if (response.status === 404) {
    return { kind: "notFound", interruptionIds: [] };
  }
  throw unexpectedAnswer(fullViewPath, response);
}

/**
 * Records one action. `entryId` is the caller's: sent twice, the backend applies it once. Rejects
 * when the answer does not say whether it was recorded.
 */
export async function recordAction(
  client: ApiClient,
  gameId: string,
  action: BoutAction,
  entryId: string,
  signal: AbortSignal,
): Promise<RecordAnswer> {
  if (action.kind === "reopen" && action.isApproved) {
    return reopenApproved(client, gameId, action, entryId, signal);
  }
  const { data, error, response } = await post(client, action, entryId, {
    params: { path: { gameId } },
    signal,
  });
  if (data !== undefined) {
    return {
      kind: "recorded",
      game: toGame(data.game),
      warnings: data.raisedWarnings,
    };
  }
  switch (response.status) {
    case 401:
      return { kind: "signedOut" };
    case 409: {
      const current = currentOf(error);
      return current === undefined
        ? { kind: "refused" }
        : { kind: "changed", game: toGame(current) };
    }
    case 400:
    case 403:
    case 404:
      return { kind: "refused" };
    default:
      throw unexpectedAnswer(response.url, response, "POST");
  }
}

/**
 * The backend takes the approval back first, then the result under it. The second step has the
 * action's id, so that id tells whether both landed, and a retry sends the same two.
 */
async function reopenApproved(
  client: ApiClient,
  gameId: string,
  action: Extract<BoutAction, { kind: "reopen" }>,
  entryId: string,
  signal: AbortSignal,
): Promise<RecordAnswer> {
  const step = { ...action, isApproved: false };
  const first = await recordAction(
    client,
    gameId,
    step,
    `${entryId}-approval`,
    signal,
  );
  if (first.kind !== "recorded") {
    return first;
  }
  const second = await recordAction(
    client,
    gameId,
    { ...step, expectedVersion: action.expectedVersion + 1 },
    entryId,
    signal,
  );
  // The approval is gone all the same, so the bout is not as it was.
  return second.kind === "refused"
    ? { kind: "changed", game: first.game }
    : second;
}

type Target = {
  readonly params: { readonly path: { readonly gameId: string } };
  readonly signal: AbortSignal;
};

function post(
  client: ApiClient,
  action: BoutAction,
  id: string,
  target: Target,
) {
  switch (action.kind) {
    case "startClock":
    case "pauseClock":
      return client.POST("/api/v1/kumite-games/{gameId}/clock-actions", {
        ...target,
        body: {
          id,
          timer: "MAIN",
          action: action.kind === "startClock" ? "START" : "PAUSE",
          timeShownMs: action.timeShownMs,
        },
      });
    case "addTime":
      return client.POST("/api/v1/kumite-games/{gameId}/clock-actions", {
        ...target,
        body: {
          id,
          timer: "MAIN",
          action: "ADD_TIME",
          timeShownMs: action.timeShownMs,
          amountMs: action.amountMs,
        },
      });
    case "setTime":
      return client.POST("/api/v1/kumite-games/{gameId}/clock-actions", {
        ...target,
        body: {
          id,
          timer: "MAIN",
          action: "SET_TIME",
          timeShownMs: action.timeShownMs,
          amountMs: action.remainingMs,
          expectedVersion: action.expectedVersion,
        },
      });
    case "record":
      return postEntry(client, action.content, target, {
        id,
        clockRemainingMs: action.clockRemainingMs,
      });
    case "cancel":
      return client.POST("/api/v1/kumite-games/{gameId}/amendments", {
        ...target,
        body: { id, kind: "CANCEL", targetId: action.target.entryId },
      });
    case "void":
      return client.POST("/api/v1/kumite-games/{gameId}/status-changes", {
        ...target,
        body: {
          id,
          kind: "VOID",
          reason: action.reason,
          expectedVersion: action.expectedVersion,
        },
      });
    case "reopen":
      return client.POST("/api/v1/kumite-games/{gameId}/status-changes", {
        ...target,
        body: {
          id,
          kind: "REOPEN",
          reason: action.reason,
          expectedVersion: action.expectedVersion,
        },
      });
    case "end": {
      const { outcome, winner, reason, isBothDisqualified } = action.result;
      return client.POST("/api/v1/kumite-games/{gameId}/endings", {
        ...target,
        body: {
          // The approval is recorded last and only with the rest, so its id tells whether the
          // ending landed. The others follow from it, so a retry sends the same three.
          approvalId: id,
          timeUpId: `${id}-time-up`,
          resultId: `${id}-result`,
          timeShownMs: action.timeShownMs,
          outcome,
          winner: winner ?? null,
          reason,
          bothDisqualified: isBothDisqualified,
          expectedVersion: action.expectedVersion,
        },
      });
    }
  }
}

function postEntry(
  client: ApiClient,
  content: EntryContent,
  target: Target,
  entry: { readonly id: string; readonly clockRemainingMs: number },
) {
  const { side } = content;
  switch (content.kind) {
    case "score":
      return client.POST("/api/v1/kumite-games/{gameId}/scores", {
        ...target,
        body: { ...entry, side, level: content.level, source: "JUDGES" },
      });
    case "penalty":
      return client.POST("/api/v1/kumite-games/{gameId}/penalties", {
        ...target,
        body: { ...entry, side, level: content.level },
      });
    case "senshu":
      return client.POST("/api/v1/kumite-games/{gameId}/senshu-records", {
        ...target,
        body: { ...entry, side, kind: content.change },
      });
  }
}

/** The game a 409 carries when the version was stale. The spec names it in words only. */
function currentOf(
  problem: Schemas["ProblemDetail"] | undefined,
): Schemas["KumiteGameResponse"] | undefined {
  return problem !== undefined && "current" in problem
    ? (problem.current as Schemas["KumiteGameResponse"])
    : undefined;
}
