import { expect, test } from "vitest";
import { aBackend, aPageOf } from "./backendFixture.ts";
import { createBout, listBouts, recordAssignment } from "./bouts.ts";

const newBout = {
  akaId: "a",
  aoId: "b",
  panel: [{ refereeId: "r", role: "KANSA" }],
  format: "ROUND_ROBIN",
  isMedalBout: false,
  isExtraBout: true,
} as const;

test("listBouts_always_translatesEachSummary", async () => {
  const { client, sent } = aBackend({
    status: 200,
    body: aPageOf([
      {
        id: "1",
        status: "FIGHTING",
        aka: {
          colour: "red",
          athlete: { id: "a", name: null, known: false },
        },
        ao: { colour: "blue", athlete: null },
        currentResult: null,
      },
      {
        id: "0",
        status: "APPROVED",
        aka: { colour: "red", athlete: null },
        ao: { colour: "blue", athlete: null },
        currentResult: {
          outcome: "WIN",
          winner: "AKA",
          reason: "POINTS",
          bothDisqualified: false,
        },
      },
      {
        id: "-1",
        status: "APPROVED",
        aka: { colour: "red", athlete: null },
        ao: { colour: "blue", athlete: null },
        currentResult: {
          outcome: "DRAW",
          winner: null,
          reason: "HIKIWAKE",
          bothDisqualified: false,
        },
      },
    ]),
  });

  await expect(listBouts(client)).resolves.toEqual([
    {
      id: "1",
      status: "FIGHTING",
      aka: { id: "a", name: undefined },
      ao: undefined,
      result: undefined,
    },
    {
      id: "0",
      status: "APPROVED",
      aka: undefined,
      ao: undefined,
      result: { outcome: "WIN", winner: "AKA" },
    },
    {
      id: "-1",
      status: "APPROVED",
      aka: undefined,
      ao: undefined,
      result: { outcome: "DRAW", winner: undefined },
    },
  ]);
  expect(sent[0]?.path).toBe("/api/v1/kumite-games?page=0&size=100");
});

test("listBouts_fails_rejects", async () => {
  const { client } = aBackend({ status: 500, body: {} });

  await expect(listBouts(client)).rejects.toThrow(
    "GET /api/v1/kumite-games answered 500",
  );
});

test("createBout_accepted_sendsItAndGivesItsId", async () => {
  const { client, sent } = aBackend({
    status: 201,
    body: {
      game: { id: "bout-1", settings: { durationMs: 120_000 } },
      raisedWarnings: [],
    },
  });

  await expect(createBout(client, newBout)).resolves.toEqual({
    kind: "created",
    boutId: "bout-1",
    defaultDurationMs: 120_000,
  });
  expect(sent).toEqual([
    {
      method: "POST",
      path: "/api/v1/kumite-games",
      body: {
        format: "ROUND_ROBIN",
        medalGame: false,
        extraGame: true,
        akaAthleteId: "a",
        aoAthleteId: "b",
        panel: [{ refereeId: "r", role: "KANSA" }],
      },
    },
  ]);
});

test("createBout_400_isRefusedAndAnythingElseRejects", async () => {
  const { client } = aBackend(
    { status: 400, body: {} },
    { status: 500, body: {} },
  );

  await expect(createBout(client, newBout)).resolves.toEqual({
    kind: "refused",
  });
  await expect(createBout(client, newBout)).rejects.toThrow(
    "POST /api/v1/kumite-games answered 500",
  );
});

test.each([
  [
    { kind: "athlete", side: "AO", athleteId: "a" },
    { kind: "ATHLETE", side: "AO", athleteId: "a" },
  ],
  [
    { kind: "panelAdd", seat: { refereeId: "r", role: "JUDGE" } },
    { kind: "PANEL_ADD", refereeId: "r", role: "JUDGE" },
  ],
  [
    { kind: "panelRemove", refereeId: "r" },
    { kind: "PANEL_REMOVE", refereeId: "r" },
  ],
] as const)("recordAssignment_%o_sends%o", async (change, body) => {
  const { client, sent } = aBackend({ status: 200, body: {} });

  await expect(
    recordAssignment(client, "bout 1", "entry-1", change),
  ).resolves.toBe("saved");
  expect(sent).toEqual([
    {
      method: "POST",
      path: "/api/v1/kumite-games/bout%201/assignments",
      body: { id: "entry-1", ...body },
    },
  ]);
});

test.each([400, 404, 409])("recordAssignment_%i_isRefused", async (status) => {
  const { client } = aBackend({ status, body: {} });

  await expect(
    recordAssignment(client, "1", "e", {
      kind: "panelRemove",
      refereeId: "r",
    }),
  ).resolves.toBe("refused");
});

test("recordAssignment_anyOtherAnswer_rejects", async () => {
  const { client } = aBackend({ status: 500, body: {} });

  await expect(
    recordAssignment(client, "1", "e", {
      kind: "panelRemove",
      refereeId: "r",
    }),
  ).rejects.toThrow("/assignments answered 500");
});
