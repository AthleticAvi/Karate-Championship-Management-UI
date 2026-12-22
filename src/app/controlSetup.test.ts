import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { aBackend, aPageOf } from "../gateways/backendFixture.ts";
import { aGameView } from "../gateways/gameViewFixture.ts";
import { createControlSetup } from "./controlSetup.ts";

const logged = vi.spyOn(console, "error");

beforeEach(() => {
  logged.mockImplementation(() => undefined);
});

afterEach(() => {
  logged.mockReset();
});

const saved = { status: 200, body: {} };
const serverError = { status: 500, body: {} };
const noBouts = { status: 200, body: aPageOf([]) };
const assignments = { akaId: "a", aoId: "b", panel: [] };
const newBout = {
  ...assignments,
  format: "ELIMINATION",
  isMedalBout: false,
  isExtraBout: false,
} as const;

test.each(["athletes", "referees"] as const)(
  "save_%s_answersOnceTheListHoldsItInNameOrder",
  async (kind) => {
    const { client, sent } = aBackend(saved, {
      status: 200,
      body: aPageOf([
        { id: "2", name: "بدر" },
        { id: "1", name: "أحمد" },
      ]),
    });
    const { list, save } = createControlSetup(client)[kind];

    await expect(save({ name: "أحمد" })).resolves.toBe("saved");

    expect(list.getSnapshot()).toMatchObject({
      items: [{ name: "أحمد" }, { name: "بدر" }],
    });
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST /api/v1/${kind}`,
      `GET /api/v1/${kind}?page=0&size=100`,
    ]);
  },
);

test("save_noUsableAnswer_isUnavailableAndStillReadsTheList", async () => {
  const { client, sent } = aBackend(serverError, {
    status: 200,
    body: aPageOf([]),
  });

  await expect(
    createControlSetup(client).athletes.save({ name: "أحمد" }),
  ).resolves.toBe("unavailable");

  expect(sent).toHaveLength(2);
  expect(logged).toHaveBeenCalledOnce();
});

test("remove_noUsableAnswer_isUnavailable", async () => {
  const { client } = aBackend(serverError, noBouts);

  await expect(createControlSetup(client).referees.remove("1")).resolves.toBe(
    "unavailable",
  );
});

test("readBout_found_givesItsPanelAndAthletes", async () => {
  const { client } = aBackend({
    status: 200,
    body: aGameView({
      status: "NOT_STARTED",
      panel: [
        { referee: { id: "r", name: null, known: false }, role: "JUDGE" },
      ],
    }),
  });

  await expect(createControlSetup(client).bouts.read("1")).resolves.toEqual({
    kind: "found",
    aka: { id: "athlete-1", name: "عبد الرحمن" },
    ao: undefined,
    panel: [{ referee: { id: "r", name: undefined }, role: "JUDGE" }],
    durations: { durationMs: 180_000, offeredMs: [120_000, 180_000] },
  });
});

test.each([404, 500])("readBout_%i_isUnavailable", async (status) => {
  const { client } = aBackend({ status, body: {} });

  await expect(createControlSetup(client).bouts.read("1")).resolves.toEqual({
    kind: "unavailable",
  });
});

test("createBout_created_readsTheBoutsAgain", async () => {
  const { client, sent } = aBackend(
    {
      status: 201,
      body: { game: { id: "1", settings: { durationMs: 180_000 } } },
    },
    noBouts,
  );

  await expect(
    createControlSetup(client).bouts.create(newBout),
  ).resolves.toEqual({
    kind: "created",
    boutId: "1",
    defaultDurationMs: 180_000,
  });

  expect(sent.at(-1)?.path).toBe("/api/v1/kumite-games?page=0&size=100");
});

test("createBout_noUsableAnswer_isUnavailable", async () => {
  const { client } = aBackend(serverError, noBouts);

  await expect(
    createControlSetup(client).bouts.create(newBout),
  ).resolves.toEqual({ kind: "unavailable" });
});

test("reassign_twoChanges_sendsEachUnderAnIdOfItsOwn", async () => {
  const { client, sent } = aBackend(saved, saved, noBouts);

  await expect(
    createControlSetup(client).bouts.reassign("1", assignments, {
      ...assignments,
      akaId: "c",
      aoId: "d",
    }),
  ).resolves.toBe("saved");

  const ids = sent
    .filter(({ method }) => method === "POST")
    .map(({ body }) => (body as { readonly id: string }).id);
  expect(new Set(ids).size).toBe(2);
});

test("reassign_oneRefused_stopsThere", async () => {
  const { client, sent } = aBackend({ status: 409, body: {} }, noBouts);

  await expect(
    createControlSetup(client).bouts.reassign("1", assignments, {
      ...assignments,
      akaId: "c",
      aoId: "d",
    }),
  ).resolves.toBe("refused");

  expect(sent.map(({ method }) => method)).toEqual(["POST", "GET"]);
});

test("reassign_noUsableAnswer_isUnavailable", async () => {
  const { client } = aBackend(serverError, noBouts);

  await expect(
    createControlSetup(client).bouts.reassign("1", assignments, {
      ...assignments,
      akaId: "c",
    }),
  ).resolves.toBe("unavailable");
});

test("accounts_noUsableAnswer_isUnavailableAndLogsNoPassword", async () => {
  const { client } = aBackend(serverError, serverError);
  const { accounts } = createControlSetup(client);

  await expect(
    accounts.create({ username: "k", password: "a-secret", role: "ADMIN" }),
  ).resolves.toBe("unavailable");
  await expect(accounts.remove("k")).resolves.toBe("unavailable");

  expect(String(logged.mock.calls)).not.toContain("a-secret");
});

test("accounts_answered_passTheAnswerOn", async () => {
  const { client } = aBackend({ status: 409, body: {} }, { status: 204 });
  const { accounts } = createControlSetup(client);

  await expect(
    accounts.create({ username: "k", password: "s", role: "ADMIN" }),
  ).resolves.toBe("taken");
  await expect(accounts.remove("k")).resolves.toBe("deleted");
});

test("save_noAnswerAtAll_isUnavailable", async () => {
  const { client } = aBackend();

  await expect(
    createControlSetup(client).athletes.save({ name: "أحمد" }),
  ).resolves.toBe("unavailable");
});

const notStarted = {
  status: 200,
  body: aGameView({ id: "1", status: "NOT_STARTED", version: 4 }),
};

test("setDuration_anotherLength_sendsItWithEveryOtherSettingAsRead", async () => {
  const { client, sent } = aBackend(notStarted, saved, noBouts);

  await expect(
    createControlSetup(client).bouts.setDuration("1", 120_000),
  ).resolves.toBe("saved");

  const fromConfiguration = [
    "pauseDelayLimitMs",
    "panelLimit",
    "rulebookVersion",
  ];
  const kept = Object.fromEntries(
    Object.entries(notStarted.body.settings).filter(
      ([name]) => !fromConfiguration.includes(name),
    ),
  );
  expect(sent[1]).toEqual({
    method: "PUT",
    path: "/api/v1/kumite-games/1/settings",
    body: { ...kept, durationMs: 120_000, expectedVersion: 4 },
  });
  expect(sent.at(-1)?.path).toBe("/api/v1/kumite-games?page=0&size=100");
});

test("setDuration_theLengthItHas_writesNothing", async () => {
  const { client, sent } = aBackend(notStarted, noBouts);

  await expect(
    createControlSetup(client).bouts.setDuration("1", 180_000),
  ).resolves.toBe("saved");

  expect(sent.map(({ method }) => method)).toEqual(["GET", "GET"]);
});

test("setDuration_aStartedBout_writesNothing", async () => {
  const { client, sent } = aBackend(
    { status: 200, body: aGameView({ status: "FIGHTING" }) },
    noBouts,
  );

  await expect(
    createControlSetup(client).bouts.setDuration("1", 120_000),
  ).resolves.toBe("started");

  expect(sent.map(({ method }) => method)).toEqual(["GET", "GET"]);
});

test.each([400, 404, 409, 500])(
  "setDuration_writeAnswers%i_isNotSaved",
  async (status) => {
    const { client } = aBackend(notStarted, { status, body: {} }, noBouts);

    await expect(
      createControlSetup(client).bouts.setDuration("1", 120_000),
    ).resolves.toBe("notSaved");
  },
);

test("setDuration_noSuchBout_isNotSaved", async () => {
  const { client } = aBackend({ status: 404, body: {} }, noBouts);

  await expect(
    createControlSetup(client).bouts.setDuration("1", 120_000),
  ).resolves.toBe("notSaved");
});

test("offeredDurations_read_givesTheBoutsOwnAndNoneWhenUnread", async () => {
  const { client } = aBackend(notStarted, serverError);
  const { bouts } = createControlSetup(client);

  await expect(bouts.offeredDurations("1")).resolves.toEqual([
    120_000, 180_000,
  ]);
  await expect(bouts.offeredDurations("1")).resolves.toEqual([]);
});
