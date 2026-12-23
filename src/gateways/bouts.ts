import type {
  AssignmentChange,
  Bout,
  CreateBoutOutcome,
  NewBout,
} from "../business/bout.ts";
import type { Athlete } from "../business/game.ts";
import { unexpectedAnswer, type ApiClient } from "./apiClient.ts";
import type { components } from "./apiSchema.ts";
import { pageSize, readAllPages } from "./pages.ts";

type Schemas = components["schemas"];

const allPath = "/api/v1/kumite-games";
const assignmentsPath = "/api/v1/kumite-games/{gameId}/assignments";

/** Every bout, newest first. */
export function listBouts(client: ApiClient): Promise<readonly Bout[]> {
  return readAllPages<Bout>(async (page) => {
    const { data, response } = await client.GET(allPath, {
      params: { query: { page, size: pageSize } },
    });
    if (data === undefined) {
      throw unexpectedAnswer(allPath, response);
    }
    return {
      page: data.page,
      content: data.content.map(({ id, status, aka, ao, currentResult }) => ({
        id,
        status,
        aka: toAthlete(aka),
        ao: toAthlete(ao),
        result:
          currentResult === null
            ? undefined
            : {
                outcome: currentResult.outcome,
                winner: currentResult.winner ?? undefined,
              },
      })),
    };
  });
}

export async function createBout(
  client: ApiClient,
  { akaId, aoId, format, isMedalBout, isExtraBout, panel }: NewBout,
): Promise<CreateBoutOutcome> {
  const { data, response } = await client.POST(allPath, {
    body: {
      format,
      medalGame: isMedalBout,
      extraGame: isExtraBout,
      akaAthleteId: akaId,
      aoAthleteId: aoId,
      panel: [...panel],
    },
  });
  if (data !== undefined) {
    const { id, settings } = data.game;
    return {
      kind: "created",
      boutId: id,
      defaultDurationMs: settings.durationMs,
    };
  }
  if (response.status === 400) {
    return { kind: "refused" };
  }
  throw unexpectedAnswer(allPath, response, "POST");
}

/** `entryId` is the caller's: the backend applies one sent twice only once. */
export async function recordAssignment(
  client: ApiClient,
  boutId: string,
  entryId: string,
  change: AssignmentChange,
): Promise<"saved" | "refused"> {
  const { response } = await client.POST(assignmentsPath, {
    params: { path: { gameId: boutId } },
    body: { id: entryId, ...toAssignment(change) },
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
      throw unexpectedAnswer(assignmentsPath, response, "POST");
  }
}

function toAssignment(
  change: AssignmentChange,
): Omit<Schemas["AssignmentRequest"], "id"> {
  switch (change.kind) {
    case "athlete":
      return {
        kind: "ATHLETE",
        side: change.side,
        athleteId: change.athleteId,
      };
    case "panelAdd":
      return { kind: "PANEL_ADD", ...change.seat };
    case "panelRemove":
      return { kind: "PANEL_REMOVE", refereeId: change.refereeId };
  }
}

function toAthlete({
  athlete,
}: Schemas["SideSummaryResponse"]): Athlete | undefined {
  return athlete === null
    ? undefined
    : { id: athlete.id, name: athlete.name ?? undefined };
}
