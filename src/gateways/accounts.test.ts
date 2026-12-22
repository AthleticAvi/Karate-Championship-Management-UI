import { expect, test } from "vitest";
import { createAccount, deleteAccount } from "./accounts.ts";
import { aBackend } from "./backendFixture.ts";

const account = {
  username: "keeper",
  password: "secret",
  role: "SCOREKEEPER",
} as const;

test.each([
  [201, "created"],
  [400, "refused"],
  [409, "taken"],
] as const)("createAccount_%i_is%s", async (status, outcome) => {
  const { client, sent } = aBackend({ status, body: {} });

  await expect(createAccount(client, account)).resolves.toBe(outcome);
  expect(sent).toEqual([
    { method: "POST", path: "/api/v1/accounts", body: account },
  ]);
});

test("createAccount_anyOtherAnswer_rejectsWithoutThePassword", async () => {
  const { client } = aBackend({ status: 500, body: {} });

  await expect(createAccount(client, account)).rejects.toThrow(
    /^POST \/api\/v1\/accounts answered 500, correlation id c-1$/,
  );
});

test.each([
  [204, "deleted"],
  [404, "notFound"],
  [409, "lastAdmin"],
] as const)("deleteAccount_%i_is%s", async (status, outcome) => {
  const { client, sent } = aBackend({ status });

  await expect(deleteAccount(client, "a/b")).resolves.toBe(outcome);
  expect(sent.map(({ method, path }) => [method, path])).toEqual([
    ["DELETE", "/api/v1/accounts/a%2Fb"],
  ]);
});

test("deleteAccount_anyOtherAnswer_rejects", async () => {
  const { client } = aBackend({ status: 500 });

  await expect(deleteAccount(client, "keeper")).rejects.toThrow(
    "DELETE /api/v1/accounts/{username} answered 500",
  );
});
