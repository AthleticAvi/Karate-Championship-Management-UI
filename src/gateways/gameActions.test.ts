import { expect, test } from "vitest";
import type { BoutAction } from "../business/boutAction.ts";
import type { EntryContent } from "../business/boutLog.ts";
import { aBackend } from "./backendFixture.ts";
import { getScoredGame, recordAction } from "./gameActions.ts";
import { aFullGameView, aGameView } from "./gameViewFixture.ts";

const path = "/api/v1/kumite-games/game-1";
const recorded = {
  status: 200,
  body: {
    game: aGameView({ version: 5 }),
    raisedWarnings: ["SCORE_BEFORE_START"],
  },
};

type Answer = { readonly status: number; readonly body?: unknown };

function record(action: BoutAction, ...given: readonly Answer[]) {
  const { client, sent } = aBackend(...given);
  const answer = recordAction(
    client,
    "game-1",
    action,
    "entry-1",
    new AbortController().signal,
  );
  return { answer, sent };
}

function entry(content: EntryContent): BoutAction {
  return { kind: "record", content, clockRemainingMs: 1500 };
}

test.each<{
  readonly name: string;
  readonly action: BoutAction;
  readonly to: string;
  readonly body: object;
}>([
  {
    name: "start",
    action: { kind: "startClock", timeShownMs: 1500 },
    to: "clock-actions",
    body: { timer: "MAIN", action: "START", timeShownMs: 1500 },
  },
  {
    name: "pause",
    action: { kind: "pauseClock", timeShownMs: 1500 },
    to: "clock-actions",
    body: { timer: "MAIN", action: "PAUSE", timeShownMs: 1500 },
  },
  {
    name: "addTime",
    action: { kind: "addTime", timeShownMs: 1500, amountMs: 10_000 },
    to: "clock-actions",
    body: {
      timer: "MAIN",
      action: "ADD_TIME",
      timeShownMs: 1500,
      amountMs: 10_000,
    },
  },
  {
    name: "setTime",
    action: {
      kind: "setTime",
      timeShownMs: 1500,
      remainingMs: 9000,
      expectedVersion: 4,
    },
    to: "clock-actions",
    body: {
      timer: "MAIN",
      action: "SET_TIME",
      timeShownMs: 1500,
      amountMs: 9000,
      expectedVersion: 4,
    },
  },
  {
    name: "score",
    action: entry({ kind: "score", side: "AKA", level: "WAZA_ARI" }),
    to: "scores",
    body: {
      side: "AKA",
      level: "WAZA_ARI",
      source: "JUDGES",
      clockRemainingMs: 1500,
    },
  },
  {
    name: "penalty",
    action: entry({ kind: "penalty", side: "AO", level: "HANSOKU_CHUI" }),
    to: "penalties",
    body: { side: "AO", level: "HANSOKU_CHUI", clockRemainingMs: 1500 },
  },
  {
    name: "senshu",
    action: entry({ kind: "senshu", side: "AO", change: "WITHDRAWN" }),
    to: "senshu-records",
    body: { side: "AO", kind: "WITHDRAWN", clockRemainingMs: 1500 },
  },
  {
    name: "cancel",
    action: {
      kind: "cancel",
      target: {
        entryId: "score-7",
        order: 7,
        clockRemainingMs: undefined,
        isCancelled: false,
        content: { kind: "score", side: "AO", level: "YUKO" },
      },
    },
    to: "amendments",
    body: { kind: "CANCEL", targetId: "score-7" },
  },
  {
    name: "void",
    action: { kind: "void", reason: "abandoned", expectedVersion: 4 },
    to: "status-changes",
    body: { kind: "VOID", reason: "abandoned", expectedVersion: 4 },
  },
])("recordAction_$name_sendsItUnderItsId", async ({ action, to, body }) => {
  const { answer, sent } = record(action, recorded);

  expect(await answer).toMatchObject({
    kind: "recorded",
    game: { version: 5 },
    warnings: ["SCORE_BEFORE_START"],
  });
  expect(sent).toEqual([
    { method: "POST", path: `${path}/${to}`, body: { id: "entry-1", ...body } },
  ]);
});

test("recordAction_end_sendsThreeIdsARetrySendsAgain", async () => {
  const { answer, sent } = record(
    {
      kind: "end",
      timeShownMs: 0,
      expectedVersion: 4,
      result: {
        outcome: "NO_RESULT",
        winner: undefined,
        reason: "DOUBLE_DISQUALIFICATION",
        isBothDisqualified: true,
      },
    },
    recorded,
  );
  await answer;

  expect(sent).toEqual([
    {
      method: "POST",
      path: `${path}/endings`,
      body: {
        approvalId: "entry-1",
        timeUpId: "entry-1-time-up",
        resultId: "entry-1-result",
        timeShownMs: 0,
        outcome: "NO_RESULT",
        winner: null,
        reason: "DOUBLE_DISQUALIFICATION",
        bothDisqualified: true,
        expectedVersion: 4,
      },
    },
  ]);
});

const reopen: BoutAction = {
  kind: "reopen",
  reason: "wrong winner",
  isApproved: true,
  expectedVersion: 4,
};

function reopening(id: string, expectedVersion: number) {
  return {
    method: "POST",
    path: `${path}/status-changes`,
    body: { id, kind: "REOPEN", reason: "wrong winner", expectedVersion },
  };
}

test("recordAction_reopen_takesTheApprovalBackThenTheResult", async () => {
  const { answer, sent } = record(
    reopen,
    {
      status: 200,
      body: { ...recorded.body, game: aGameView({ version: 5 }) },
    },
    {
      status: 200,
      body: { ...recorded.body, game: aGameView({ version: 6 }) },
    },
  );

  expect(await answer).toMatchObject({
    kind: "recorded",
    game: { version: 6 },
  });
  expect(sent).toEqual([
    reopening("entry-1-approval", 4),
    reopening("entry-1", 5),
  ]);
});

test("recordAction_reopenRefused_sendsNothingMore", async () => {
  const { answer, sent } = record(reopen, {
    status: 403,
    body: { status: 403 },
  });

  expect(await answer).toEqual({ kind: "refused" });
  expect(sent).toHaveLength(1);
});

test("recordAction_reopenChangedBetweenItsSteps_answersTheGameAsItStands", async () => {
  const { answer } = record(reopen, recorded, {
    status: 409,
    body: { status: 409, current: aGameView({ version: 6 }) },
  });

  expect(await answer).toMatchObject({ kind: "changed", game: { version: 6 } });
});

test("recordAction_reopenRefusedAtItsSecondStep_tellsTheBoutHasChanged", async () => {
  const { answer } = record(reopen, recorded, {
    status: 409,
    body: { status: 409 },
  });

  expect(await answer).toMatchObject({ kind: "changed", game: { version: 5 } });
});

test("recordAction_reopenNotApproved_takesOnlyTheResultBack", async () => {
  const { answer, sent } = record({ ...reopen, isApproved: false }, recorded);

  expect(await answer).toMatchObject({ kind: "recorded" });
  expect(sent).toEqual([reopening("entry-1", 4)]);
});

const start: BoutAction = { kind: "startClock", timeShownMs: 1 };

test("recordAction_staleVersion_answersTheGameAsItStands", async () => {
  const { answer } = record(start, {
    status: 409,
    body: { status: 409, current: aGameView({ version: 8 }) },
  });

  expect(await answer).toMatchObject({ kind: "changed", game: { version: 8 } });
});

test.each([
  { status: 400, kind: "refused" },
  { status: 401, kind: "signedOut" },
  { status: 403, kind: "refused" },
  { status: 404, kind: "refused" },
  { status: 409, kind: "refused" },
])("recordAction_$status_is_$kind", async ({ status, kind }) => {
  const { answer } = record(start, { status, body: { status } });

  expect(await answer).toEqual({ kind });
});

test("recordAction_serverFails_rejectsAsItMayHaveBeenRecorded", async () => {
  const { answer } = record(start, { status: 500, body: { status: 500 } });

  await expect(answer).rejects.toThrow("500, correlation id c-1");
});

test("getScoredGame_clockTheBackendStopped_isNamed", async () => {
  const { client, sent } = aBackend(
    { status: 200, body: aFullGameView(["recover-1"]) },
    { status: 404 },
    { status: 503 },
  );
  const get = () =>
    getScoredGame(client, "game-1", new AbortController().signal);

  expect(await get()).toMatchObject({
    kind: "found",
    game: { id: "game-1" },
    interruptionIds: ["recover-1"],
  });
  expect(await get()).toEqual({ kind: "notFound", interruptionIds: [] });
  await expect(get()).rejects.toThrow("503");
  expect(sent[0]?.path).toBe(`${path}/full-view`);
});
