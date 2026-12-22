import { expect, test } from "vitest";
import type { Credentials } from "../business/account.ts";
import { getAccount } from "./account.ts";
import { createAuthorizedClient } from "./authorizedClient.ts";

const keeper = { username: "keeper", password: "one" };
const admin = { username: "admin", password: "two" };
// Base64 of "keeper:one" and "admin:two", worked out outside the code under test.
const asKeeper = "Basic a2VlcGVyOm9uZQ==";
const asAdmin = "Basic YWRtaW46dHdv";

// A caller whose credentials the test changes, and a backend that answers every request alike,
// after `beforeAnswer` runs.
function setUp(
  signedIn: Credentials | undefined,
  status: number,
  beforeAnswer: (signIn: (next: Credentials) => void) => void = () => undefined,
) {
  let current = signedIn;
  const sent: (string | null)[] = [];
  const refused: (Credentials | undefined)[] = [];
  const client = createAuthorizedClient(
    {
      getCredentials: () => current,
      onRefused: () => {
        refused.push(current);
      },
    },
    {
      baseUrl: "http://127.0.0.1:8787",
      fetch: (request) => {
        sent.push(request.headers.get("authorization"));
        beforeAnswer((next) => {
          current = next;
        });
        return Promise.resolve(Response.json({}, { status }));
      },
    },
  );
  return { client, sent, refused };
}

test("request_signedIn_carriesTheCallersCredentials", async () => {
  const { client, sent } = setUp(keeper, 200);

  await client.GET("/api/v1/me");

  expect(sent).toEqual([asKeeper]);
});

test("request_nobodySignedIn_carriesNone", async () => {
  const { client, sent } = setUp(undefined, 200);

  await client.GET("/api/v1/me");

  expect(sent).toEqual([null]);
});

test("request_withItsOwnCredentials_keepsThem", async () => {
  const { client, sent } = setUp(keeper, 200);

  await getAccount(client, admin);

  expect(sent).toEqual([asAdmin]);
});

test("answer_401ToTheCallersCredentials_reportsThemRefused", async () => {
  const { client, refused } = setUp(keeper, 401);

  await client.GET("/api/v1/me");

  expect(refused).toEqual([keeper]);
});

test.each([200, 403, 500])("answer_%i_reportsNothing", async (status) => {
  const { client, refused } = setUp(keeper, status);

  await client.GET("/api/v1/me");

  expect(refused).toEqual([]);
});

test("answer_401WhileNobodyIsSignedIn_reportsNothing", async () => {
  const { client, refused } = setUp(undefined, 401);

  await getAccount(client, keeper);

  expect(refused).toEqual([]);
});

test("answer_401ToAnEarlierSession_leavesTheNewOne", async () => {
  const { client, refused } = setUp(keeper, 401, (signIn) => {
    signIn(admin);
  });

  await client.GET("/api/v1/me");

  expect(refused).toEqual([]);
});
