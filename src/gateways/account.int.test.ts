import { http, HttpResponse } from "msw/http";
import { expect } from "vitest";
import { test } from "../app/testing/network.ts";
import { getAccount } from "./account.ts";
import { createApiClient } from "./apiClient.ts";

// The browser's own fetch, from the page's origin, with the client the app builds: no options.
const credentials = { username: "حكم", password: "كلمة-سر" };
// Base64 of "حكم:كلمة-سر" in UTF-8, as RFC 7617 and the backend read it.
const authorization = "Basic 2K3Zg9mFOtmD2YTZhdipLdiz2LE=";

test("getAccount_validCredentials_mapsTheAnswerToTheAccount", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", ({ request }) =>
      request.headers.get("authorization") === authorization
        ? HttpResponse.json({ username: "حكم", role: "SCOREKEEPER" })
        : new HttpResponse(null, { status: 401 }),
    ),
  );

  const lookup = await getAccount(createApiClient(), credentials);

  expect(lookup).toEqual({
    kind: "found",
    account: { username: "حكم", role: "SCOREKEEPER" },
  });
});

test("getAccount_unauthorized_answersUnauthorized", async ({ network }) => {
  network.use(
    http.get("/api/v1/me", () => new HttpResponse(null, { status: 401 })),
  );

  const lookup = await getAccount(createApiClient(), credentials);

  expect(lookup).toEqual({ kind: "unauthorized" });
});

test("getAccount_serverError_rejectsWithTheCorrelationId", async ({
  network,
}) => {
  network.use(
    http.get(
      "/api/v1/me",
      () =>
        new HttpResponse(null, {
          status: 500,
          headers: { "X-Correlation-ID": "abc-123" },
        }),
    ),
  );

  const lookup = getAccount(createApiClient(), credentials);

  await expect(lookup).rejects.toThrow(
    "GET /api/v1/me answered 500, correlation id abc-123",
  );
});
