import { http, HttpResponse, type HttpHandler } from "msw/http";
import { sse } from "msw/sse";
import type { components } from "../../gateways/apiSchema.ts";
import { aGameView, aSideView } from "../../gateways/gameViewFixture.ts";
import { aPage } from "./championshipFixture.ts";

// A stand-in for one game on the backend that keeps what is recorded on it, so a test sees an
// action come back in the scores, the log and the clock. It counts points and nothing cleverer:
// the rules are the backend's own.

type Schemas = components["schemas"];
type GameView = Schemas["KumiteGameResponse_Public"];
type SideView = Schemas["SideResponse_Public"];
type LastAction = Schemas["LastActionResponse_Public"];

export type Write = {
  readonly path: string;
  readonly body: Readonly<Record<string, unknown>> & { readonly id?: string };
};

export type ScoredGame = {
  view: GameView;
  account: Schemas["AccountResponse"];
  /** Each write received, in order. */
  readonly writes: Write[];
  /** Answers the next write instead of recording it. */
  answerNext: (() => Response) | undefined;
  /** What each write waits for: to be recorded, and once recorded and streamed, to be answered. */
  readonly waits: { recording?: Promise<void>; answer?: Promise<void> };
  /** The clock actions the backend made itself, told in the scorekeeper's view only. */
  interruptionIds: readonly string[];
  readonly handlers: readonly HttpHandler[];
};

const points = { yuko: 1, wazaAri: 2, ippon: 3 };

export function aScoredGame(start: Partial<GameView> = {}): ScoredGame {
  const url = "/api/v1/kumite-games/game-1";
  const streams: ((lastAction: LastAction | null) => void)[] = [];
  let order = 0;
  let statusBeforeResult: GameView["status"] = "TIME_UP";
  const change = (fields: Partial<GameView>) => {
    state.view = {
      ...state.view,
      ...fields,
      version: state.view.version + 1,
      serverTime: new Date().toISOString(),
    };
  };
  const changeSide = (
    side: "AKA" | "AO",
    changed: (now: SideView) => SideView,
  ) => {
    change(
      side === "AKA"
        ? { aka: tallied(changed(state.view.aka)) }
        : { ao: tallied(changed(state.view.ao)) },
    );
  };
  const entry = (id: string, clockRemainingMs?: number | null) => {
    order += 1;
    return {
      exchange: 1,
      clockRemainingMs: clockRemainingMs ?? null,
      cancelled: false,
      meta: { id, order, recordedAt: "2027-01-02T09:00:00Z" },
    };
  };

  const recorders = new Map<string, (body: never) => void>([
    [
      "scores",
      ({ id, side, level, clockRemainingMs }: Schemas["ScoreRequest"]) => {
        changeSide(side, (now) => ({
          ...now,
          scores: [
            ...now.scores,
            { level, source: "JUDGES", ...entry(id, clockRemainingMs) },
          ],
        }));
      },
    ],
    [
      "penalties",
      ({ id, side, level }: Schemas["PenaltyRequest"]) => {
        changeSide(side, (now) => ({
          ...now,
          penalties: [
            ...now.penalties,
            { level, infraction: null, ...entry(id) },
          ],
        }));
      },
    ],
    [
      "senshu-records",
      ({ id, side, kind }: Schemas["SenshuRecordRequest"]) => {
        changeSide(side, (now) => ({ ...now, senshu: kind === "AWARDED" }));
        change({
          senshuRecords: [
            ...state.view.senshuRecords,
            { side, kind, ...entry(id) },
          ],
        });
      },
    ],
    [
      "amendments",
      ({ targetId }: Schemas["AmendmentRequest"]) => {
        const cancelIn = (side: SideView) =>
          tallied({
            ...side,
            scores: withCancelled(side.scores, targetId),
            penalties: withCancelled(side.penalties, targetId),
          });
        change({
          aka: cancelIn(state.view.aka),
          ao: cancelIn(state.view.ao),
          senshuRecords: withCancelled(state.view.senshuRecords, targetId),
        });
      },
    ],
    [
      "clock-actions",
      ({
        id,
        action,
        timeShownMs,
        amountMs,
      }: Schemas["ClockActionRequest"]) => {
        const { status, mainClock } = state.view;
        const isAdded = action === "ADD_TIME";
        const leftMs = mainClock.running ? timeShownMs : mainClock.remainingMs;
        change({
          status: isAdded && status === "NOT_STARTED" ? status : "FIGHTING",
          mainClock: isAdded
            ? { ...mainClock, remainingMs: leftMs + (amountMs ?? 0) }
            : {
                running: action === "START",
                remainingMs: amountMs ?? timeShownMs,
              },
          clockActions: [
            ...state.view.clockActions,
            {
              timer: "MAIN",
              side: null,
              action,
              timeShownMs,
              amountMs: amountMs ?? null,
              pauseReason: null,
              meta: entry(id).meta,
            },
          ],
        });
      },
    ],
    [
      "status-changes",
      ({ kind }: Schemas["StatusChangeRequest"]) => {
        if (kind === "VOID") {
          change({ status: "VOIDED", currentResult: null });
        } else if (state.view.status === "APPROVED") {
          change({ status: "DECIDED" });
        } else {
          change({ status: statusBeforeResult, currentResult: null });
        }
      },
    ],
    [
      "endings",
      ({
        outcome,
        winner = null,
        reason,
        bothDisqualified,
        resultId,
      }: Schemas["EndingRequest"]) => {
        const isFighting = state.view.status === "FIGHTING";
        statusBeforeResult = isFighting ? "TIME_UP" : state.view.status;
        change({
          status: "APPROVED",
          mainClock: isFighting
            ? { running: false, remainingMs: 0 }
            : state.view.mainClock,
          currentResult: {
            outcome,
            winner,
            reason,
            bothDisqualified,
            suggested: null,
            meta: entry(resultId).meta,
          },
        });
      },
    ],
  ]);

  const state: ScoredGame = {
    view: aGameView({
      status: "NOT_STARTED",
      aka: aSideView({
        athlete: { id: "athlete-1", name: "محمد", known: true },
      }),
      ao: aSideView({
        colour: "blue",
        athlete: { id: "athlete-2", name: "Omar", known: true },
      }),
      ...start,
    }),
    account: { username: "keeper", role: "SCOREKEEPER" },
    writes: [],
    answerNext: undefined,
    waits: {},
    interruptionIds: [],
    handlers: [
      http.get("/api/v1/me", () => HttpResponse.json(state.account)),
      http.get("/api/v1/kumite-games", () => {
        const { id, status, aka, ao } = state.view;
        return HttpResponse.json(
          aPage([{ id, status, aka, ao, currentResult: null }]),
        );
      }),
      http.get(url, () => HttpResponse.json(state.view)),
      http.get(`${url}/full-view`, () =>
        HttpResponse.json({
          ...state.view,
          clockActions: state.view.clockActions.map((action) => ({
            ...action,
            meta: {
              ...action.meta,
              raisedWarnings: state.interruptionIds.includes(action.meta.id)
                ? ["CLOCK_INTERRUPTED"]
                : [],
            },
          })),
        }),
      ),
      sse(`${url}/changes`, ({ client }) => {
        streams.push((lastAction) => {
          client.send({
            id: String(state.view.version),
            data: JSON.stringify({ game: state.view, lastAction }),
          });
        });
      }),
      http.post(`${url}/:kind`, async ({ request, params }) => {
        const body = (await request.json()) as Write["body"];
        const path = String(params.kind);
        state.writes.push({ path, body });
        const answer = state.answerNext;
        state.answerNext = undefined;
        if (answer !== undefined) {
          return answer();
        }
        await state.waits.recording;
        recorders.get(path)?.(body as never);
        const kind = entryKinds.get(path);
        const named =
          kind === undefined ? null : { kind, entryId: String(body.id) };
        streams.forEach((send) => {
          send(named);
        });
        await state.waits.answer;
        return HttpResponse.json({ game: state.view, raisedWarnings: [] });
      }),
    ],
  };
  return state;
}

// What the stream calls the entry each path records. The others are pushed without a name.
const entryKinds = new Map<string, LastAction["kind"]>([
  ["scores", "SCORE"],
  ["penalties", "PENALTY"],
  ["senshu-records", "SENSHU_RECORD"],
  ["amendments", "AMENDMENT"],
  ["clock-actions", "CLOCK_ACTION"],
]);

function withCancelled<
  Entry extends {
    readonly meta: { readonly id: string };
    readonly cancelled: boolean;
  },
>(all: readonly Entry[], targetId: string): Entry[] {
  return all.map((each) =>
    each.meta.id === targetId ? { ...each, cancelled: true } : each,
  );
}

function tallied(side: SideView): SideView {
  const standing = side.penalties.filter(({ cancelled }) => !cancelled);
  const count = (level: Schemas["PenaltyResponse_Public"]["level"]) =>
    standing.filter((penalty) => penalty.level === level).length;
  const pointsOf = (level: Schemas["ScoreResponse_Public"]["level"]) => {
    switch (level) {
      case "YUKO":
        return points.yuko;
      case "WAZA_ARI":
        return points.wazaAri;
      case "IPPON":
        return points.ippon;
    }
  };
  return {
    ...side,
    total: side.scores
      .filter(({ cancelled }) => !cancelled)
      .reduce((sum, { level }) => sum + pointsOf(level), 0),
    chuiCount: count("CHUI"),
    hansokuChuiCount: count("HANSOKU_CHUI"),
    hansokuCount: count("HANSOKU"),
  };
}
