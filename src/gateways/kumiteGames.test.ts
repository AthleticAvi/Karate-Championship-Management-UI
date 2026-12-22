import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { GameChange } from "../business/game.ts";
import { createApiClient } from "./apiClient.ts";
import { aGameView, aSideView, FakeEventSource } from "./gameViewFixture.ts";
import { getGame, openGameChanges } from "./kumiteGames.ts";

function meta(id: string) {
  return { id, order: 1, recordedAt: "2027-01-02T09:00:00Z" };
}

const when = { exchange: 1, clockRemainingMs: 1000, cancelled: false };

function backend(status: number, body: unknown) {
  const sent: Request[] = [];
  const client = createApiClient({
    baseUrl: "http://127.0.0.1:8787",
    fetch: (request) => {
      sent.push(request);
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: {
            "Content-Type": "application/json",
            "X-Correlation-ID": "c-1",
          },
        }),
      );
    },
  });
  return { client, sent };
}

function signal(): AbortSignal {
  return new AbortController().signal;
}

beforeEach(() => {
  FakeEventSource.opened.length = 0;
  vi.stubGlobal("EventSource", FakeEventSource);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("getGame_always_asksThePublicViewPastTheCacheWithoutCredentials", async () => {
  const { client, sent } = backend(200, aGameView());

  await getGame(client, "game 1", signal());

  expect(sent.map(({ method, url, cache }) => [method, url, cache])).toEqual([
    ["GET", "http://127.0.0.1:8787/api/v1/kumite-games/game%201", "no-store"],
  ]);
  expect(sent[0]?.headers.has("Authorization")).toBe(false);
});

test("getGame_found_translatesTheViewIntoAGame", async () => {
  const { client } = backend(
    200,
    aGameView({
      panel: [
        {
          referee: { id: "referee-1", name: "ماجد", known: true },
          role: "REFEREE",
        },
        {
          referee: { id: "referee-2", name: null, known: false },
          role: "JUDGE",
        },
      ],
      version: 9,
      serverTime: "2027-01-02T09:00:01.250Z",
      status: "DECIDED",
      medalGame: true,
      mainClock: { running: true, remainingMs: 1234 },
      aka: aSideView({
        senshu: true,
        total: 3,
        chuiCount: 1,
        scores: [
          { level: "IPPON", source: "JUDGES", ...when, meta: meta("score") },
        ],
        penalties: [
          {
            level: "CHUI",
            infraction: "JOGAI",
            ...when,
            cancelled: true,
            meta: meta("penalty"),
          },
        ],
      }),
      ao: aSideView({
        athlete: { id: "gone", name: null, known: false },
        hansokuChuiCount: 2,
        hansokuCount: 3,
        shikkakuCount: 4,
        disqualified: true,
      }),
      clockActions: [
        {
          timer: "MAIN",
          side: null,
          action: "START",
          timeShownMs: 1,
          amountMs: null,
          pauseReason: null,
          meta: meta("clock"),
        },
      ],
      senshuRecords: [
        {
          side: "AO",
          kind: "WITHDRAWN",
          ...when,
          clockRemainingMs: null,
          cancelled: true,
          meta: meta("senshu"),
        },
      ],
      statusChanges: [{ kind: "APPROVE", meta: meta("status") }],
      currentResult: {
        outcome: "WIN",
        winner: "AKA",
        reason: "POINTS",
        bothDisqualified: false,
        suggested: null,
        meta: meta("result"),
      },
      suggestedResult: {
        outcome: "DRAW",
        winner: null,
        reason: "HIKIWAKE",
        bothDisqualified: true,
      },
    }),
  );

  const lookup = await getGame(client, "game-1", signal());

  expect(lookup).toMatchObject({
    kind: "found",
    game: {
      id: "game-1",
      version: 9,
      serverTimeMs: Date.UTC(2027, 0, 2, 9, 0, 1, 250),
      status: "DECIDED",
      format: "ELIMINATION",
      isMedalGame: true,
      isExtraGame: false,
      panel: [
        { referee: { id: "referee-1", name: "ماجد" }, role: "REFEREE" },
        { referee: { id: "referee-2", name: undefined }, role: "JUDGE" },
      ],
      chuiLimit: 3,
      mainClock: { isRunning: true, remainingMs: 1234 },
      aka: {
        athlete: { id: "athlete-1", name: "عبد الرحمن" },
        total: 3,
        hasSenshu: true,
        chuiCount: 1,
        scores: [
          {
            entryId: "score",
            order: 1,
            clockRemainingMs: 1000,
            level: "IPPON",
            isCancelled: false,
          },
        ],
        penalties: [{ entryId: "penalty", level: "CHUI", isCancelled: true }],
      },
      ao: {
        athlete: { id: "gone", name: undefined },
        hansokuChuiCount: 2,
        hansokuCount: 3,
        shikkakuCount: 4,
        isDisqualified: true,
      },
      clockActions: [{ entryId: "clock", timer: "MAIN", action: "START" }],
      senshuRecords: [
        {
          entryId: "senshu",
          order: 1,
          clockRemainingMs: undefined,
          side: "AO",
          change: "WITHDRAWN",
          isCancelled: true,
        },
      ],
      statusChanges: [{ entryId: "status", kind: "APPROVE" }],
      result: {
        outcome: "WIN",
        winner: "AKA",
        reason: "POINTS",
        isBothDisqualified: false,
      },
      suggestedResult: {
        outcome: "DRAW",
        winner: undefined,
        reason: "HIKIWAKE",
        isBothDisqualified: true,
      },
    },
  });
});

test("getGame_entriesOfEveryKind_listsEachEntryId", async () => {
  const side = (name: string) =>
    aSideView({
      scores: [
        {
          level: "YUKO",
          source: "JUDGES",
          ...when,
          meta: meta(`${name}-score`),
        },
      ],
      penalties: [
        {
          level: "CHUI",
          infraction: null,
          ...when,
          meta: meta(`${name}-penalty`),
        },
      ],
    });
  const { client } = backend(
    200,
    aGameView({
      aka: side("aka"),
      ao: side("ao"),
      clockActions: [
        {
          timer: "MAIN",
          side: null,
          action: "START",
          timeShownMs: 1,
          amountMs: null,
          pauseReason: null,
          meta: meta("clock"),
        },
      ],
      senshuRecords: [
        { side: "AO", kind: "AWARDED", ...when, meta: meta("senshu") },
      ],
      assignments: [
        {
          kind: "ATHLETE",
          side: "AKA",
          athleteId: "athlete-1",
          refereeId: null,
          role: null,
          meta: meta("assignment"),
        },
      ],
      amendments: [
        { kind: "CANCEL", targetId: "aka-score", meta: meta("amendment") },
      ],
      results: [
        {
          outcome: "WIN",
          winner: "AO",
          reason: "SENSHU",
          bothDisqualified: false,
          suggested: null,
          meta: meta("result"),
        },
      ],
      statusChanges: [{ kind: "VOID", meta: meta("status") }],
    }),
  );

  const lookup = await getGame(client, "game-1", signal());

  expect(
    lookup.kind === "found" ? lookup.game.entryIds.toSorted() : lookup,
  ).toEqual([
    "aka-penalty",
    "aka-score",
    "amendment",
    "ao-penalty",
    "ao-score",
    "assignment",
    "clock",
    "result",
    "senshu",
    "status",
  ]);
});

test("getGame_backendAnswers404_reportsNotFound", async () => {
  const { client } = backend(404, {});

  await expect(getGame(client, "game-1", signal())).resolves.toEqual({
    kind: "notFound",
  });
});

test("getGame_backendFailsOtherwise_throwsWithStatusAndCorrelationId", async () => {
  const { client } = backend(500, {});

  await expect(getGame(client, "game-1", signal())).rejects.toThrow(
    "GET /api/v1/kumite-games/{gameId} answered 500, correlation id c-1",
  );
});

// Opens the stream and records what the listener is told, in order.
function listen(gameId = "game-1") {
  const heard: (string | GameChange)[] = [];
  const close = openGameChanges(gameId, {
    opened: () => heard.push("opened"),
    changed: (change) => heard.push(change),
    dropped: () => heard.push("dropped"),
    failed: () => heard.push("failed"),
  });
  const source = FakeEventSource.opened[0];
  if (source === undefined) {
    throw new Error("No stream was opened");
  }
  return { heard, close, source };
}

test("openGameChanges_always_opensTheGamesStreamOnTheSameOrigin", () => {
  const { source } = listen("game/1");

  expect(source.url).toBe("/api/v1/kumite-games/game%2F1/changes");
});

test("openGameChanges_event_isTranslatedIntoAChange", () => {
  const { heard, source } = listen();

  source.open();
  source.send({
    game: aGameView({ version: 7 }),
    lastAction: { kind: "PENALTY", entryId: "p-1" },
  });

  expect(heard).toMatchObject([
    "opened",
    { game: { version: 7 }, action: { kind: "PENALTY", entryId: "p-1" } },
  ]);
});

test("openGameChanges_eventWithoutAnAction_hasNone", () => {
  const { heard, source } = listen();

  source.send({ game: aGameView(), lastAction: null });

  expect(heard).toMatchObject([{ action: undefined }]);
});

test("openGameChanges_connectionLostAndThenRefused_tellsTheTwoApart", () => {
  const { heard, source } = listen();

  source.drop();
  source.fail();

  expect(heard).toEqual(["dropped", "failed"]);
});

test("openGameChanges_closed_closesTheStream", () => {
  const { close, source } = listen();

  close();

  expect(source.readyState).toBe(FakeEventSource.CLOSED);
});
