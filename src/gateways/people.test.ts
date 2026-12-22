import { expect, test } from "vitest";
import { aBackend, aPageOf } from "./backendFixture.ts";
import { deletePerson, listPeople, savePerson } from "./people.ts";

test("listPeople_moreThanAPage_readsEveryPageInOrder", async () => {
  const { client, sent } = aBackend(
    {
      status: 200,
      body: aPageOf([{ id: "1", name: "أحمد", weightKg: 40.5 }], 3),
    },
    { status: 200, body: aPageOf([{ id: "2", name: "بدر", weightKg: null }]) },
    { status: 200, body: aPageOf([{ id: "3", name: "جابر", weightKg: null }]) },
  );

  await expect(listPeople(client, "athletes")).resolves.toEqual([
    { id: "1", name: "أحمد", weightKg: 40.5 },
    { id: "2", name: "بدر", weightKg: undefined },
    { id: "3", name: "جابر", weightKg: undefined },
  ]);
  // 100 is the most the backend puts on a page: it cuts a larger size without a word.
  expect(sent.map(({ path }) => path)).toEqual([
    "/api/v1/athletes?page=0&size=100",
    "/api/v1/athletes?page=1&size=100",
    "/api/v1/athletes?page=2&size=100",
  ]);
});

test("listPeople_noneRegistered_readsOnePage", async () => {
  const { client, sent } = aBackend({ status: 200, body: aPageOf([], 0) });

  await expect(listPeople(client, "referees")).resolves.toEqual([]);
  expect(sent.map(({ path }) => path)).toEqual([
    "/api/v1/referees?page=0&size=100",
  ]);
});

test("listPeople_aPageFails_rejects", async () => {
  const { client } = aBackend({ status: 500, body: {} });

  await expect(listPeople(client, "athletes")).rejects.toThrow(
    "GET /api/v1/athletes answered 500, correlation id c-1",
  );
});

test.each([
  ["athletes", { name: "أحمد", weightKg: 40 }, { name: "أحمد", weightKg: 40 }],
  ["athletes", { name: "أحمد" }, { name: "أحمد", weightKg: null }],
  // A referee has no weight: the backend refuses a field it does not take.
  ["referees", { name: "أحمد", weightKg: 40 }, { name: "أحمد" }],
] as const)("savePerson_%s_sends%o", async (kind, details, body) => {
  const { client, sent } = aBackend(
    { status: 201, body: {} },
    { status: 200, body: {} },
  );

  await expect(savePerson(client, kind, details)).resolves.toBe("saved");
  await expect(savePerson(client, kind, details, "id 1")).resolves.toBe(
    "saved",
  );

  expect(sent).toEqual([
    { method: "POST", path: `/api/v1/${kind}`, body },
    { method: "PUT", path: `/api/v1/${kind}/id%201`, body },
  ]);
});

test.each([
  [400, "refused"],
  [409, "refused"],
  [404, "notFound"],
] as const)("savePerson_%i_is%s", async (status, outcome) => {
  const { client } = aBackend({ status, body: {} });

  await expect(
    savePerson(client, "athletes", { name: "أحمد" }, "1"),
  ).resolves.toBe(outcome);
});

test("savePerson_anyOtherAnswer_rejectsNamingTheCall", async () => {
  const { client } = aBackend(
    { status: 500, body: {} },
    { status: 500, body: {} },
  );

  await expect(
    savePerson(client, "referees", { name: "أحمد" }),
  ).rejects.toThrow("POST /api/v1/referees answered 500");
  await expect(
    savePerson(client, "referees", { name: "أحمد" }, "1"),
  ).rejects.toThrow("PUT /api/v1/referees/{refereeId} answered 500");
});

test.each([
  ["athletes", 204, "deleted"],
  ["referees", 204, "deleted"],
  ["athletes", 404, "deleted"],
  ["referees", 409, "inUse"],
] as const)("deletePerson_%s%i_is%s", async (kind, status, outcome) => {
  const { client, sent } = aBackend({ status });

  await expect(deletePerson(client, kind, "1")).resolves.toBe(outcome);
  expect(sent).toEqual([
    { method: "DELETE", path: `/api/v1/${kind}/1`, body: undefined },
  ]);
});

test("deletePerson_anyOtherAnswer_rejects", async () => {
  const { client } = aBackend({ status: 500 });

  await expect(deletePerson(client, "athletes", "1")).rejects.toThrow(
    "DELETE /api/v1/athletes/{athleteId} answered 500",
  );
});
