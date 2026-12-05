import { expect, test } from "vitest";
import { getAccount } from "./account.ts";
import { createApiClient } from "./apiClient.ts";

const credentials = { username: "admin", password: "secret" };

// Records the one request the client sends, and answers it with the given response.
function backend(answer: Response): {
  client: ReturnType<typeof createApiClient>;
  sent: Request[];
} {
  const sent: Request[] = [];
  const client = createApiClient({
    baseUrl: "http://127.0.0.1:8787",
    fetch: (request) => {
      sent.push(request);
      return Promise.resolve(answer);
    },
  });
  return { client, sent };
}

function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = { "Content-Type": "application/json" },
): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function problem(status: number, correlationId?: string): Response {
  return json(
    status,
    { title: "Problem", status, detail: "", instance: "/api/v1/me" },
    {
      "Content-Type": "application/problem+json",
      ...(correlationId === undefined
        ? {}
        : { "X-Correlation-ID": correlationId }),
    },
  );
}

test("getAccount_always_asksMeWithHttpBasicCredentials", async () => {
  const { client, sent } = backend(
    json(200, { username: "admin", role: "ADMIN" }),
  );

  await getAccount(client, credentials);

  expect(sent.map((request) => [request.method, request.url])).toEqual([
    ["GET", "http://127.0.0.1:8787/api/v1/me"],
  ]);
  expect(sent[0]?.headers.get("Authorization")).toBe("Basic YWRtaW46c2VjcmV0");
});

test("getAccount_whenCredentialsAreNotAscii_encodesThemAsUtf8", async () => {
  const { client, sent } = backend(
    json(200, { username: "حكم", role: "SCOREKEEPER" }),
  );

  await getAccount(client, { username: "حكم", password: "كلمة" });

  // The base64 of the UTF-8 bytes of "حكم:كلمة", worked out outside the code under test.
  expect(sent[0]?.headers.get("Authorization")).toBe(
    "Basic 2K3Zg9mFOtmD2YTZhdip",
  );
});

test("getAccount_whenBackendAnswersOk_returnsTheAccount", async () => {
  const { client } = backend(
    json(200, { username: "keeper", role: "SCOREKEEPER" }),
  );

  await expect(getAccount(client, credentials)).resolves.toEqual({
    kind: "found",
    account: { username: "keeper", role: "SCOREKEEPER" },
  });
});

test("getAccount_whenBackendAnswers401_reportsUnauthorized", async () => {
  const { client } = backend(problem(401, "c-1"));

  await expect(getAccount(client, credentials)).resolves.toEqual({
    kind: "unauthorized",
  });
});

test("getAccount_whenBackendFailsOtherwise_throwsWithStatusAndCorrelationId", async () => {
  const { client } = backend(problem(500, "c-1"));

  await expect(getAccount(client, credentials)).rejects.toThrow(
    "GET /api/v1/me answered 500, correlation id c-1",
  );
});

test("getAccount_whenFailureHasNoCorrelationId_saysNone", async () => {
  const { client } = backend(problem(502));

  await expect(getAccount(client, credentials)).rejects.toThrow(
    "GET /api/v1/me answered 502, correlation id none",
  );
});
