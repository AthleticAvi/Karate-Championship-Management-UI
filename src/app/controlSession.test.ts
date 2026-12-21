import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createControlSession } from "./controlSession.ts";

const credentials = { username: "keeper", password: "a-secret" };
const account = { username: "keeper", role: "SCOREKEEPER" };

// A backend that gives these answers in turn.
function sessionAnswered(...answers: readonly Response[]) {
  const left = answers.values();
  return createControlSession({
    baseUrl: "http://127.0.0.1:8787",
    fetch: () => {
      const { value } = left.next();
      return value === undefined
        ? Promise.reject(new TypeError("Failed to fetch"))
        : Promise.resolve(value);
    },
  });
}

const logged = vi.spyOn(console, "error");

beforeEach(() => {
  logged.mockImplementation(() => undefined);
});

afterEach(() => {
  logged.mockReset();
});

test("signIn_accepted_startsTheSession", async () => {
  const { session, signIn } = sessionAnswered(Response.json(account));

  await expect(signIn(credentials)).resolves.toBe("signedIn");

  expect(session.getSnapshot()).toEqual({ kind: "signedIn", account });
});

test("signIn_refused_staysSignedOut", async () => {
  const { session, signIn } = sessionAnswered(
    Response.json({}, { status: 401 }),
  );

  await expect(signIn(credentials)).resolves.toBe("refused");

  expect(session.getSnapshot()).toEqual({ kind: "signedOut" });
});

test("signIn_noAnswer_isUnavailableAndLogsNoCredentials", async () => {
  const { session, signIn } = sessionAnswered();

  await expect(signIn(credentials)).resolves.toBe("unavailable");

  expect(session.getSnapshot()).toEqual({ kind: "signedOut" });
  expect(logged).toHaveBeenCalledOnce();
  expect(String(logged.mock.calls)).not.toContain("a-secret");
});

test("client_401MidSession_endsTheSessionAsRefused", async () => {
  const { session, signIn, client } = sessionAnswered(
    Response.json(account),
    Response.json({}, { status: 401 }),
  );
  await signIn(credentials);

  await client.GET("/api/v1/me");

  expect(session.getSnapshot()).toEqual({ kind: "refused" });
});

test("signOut_signedIn_endsTheSession", async () => {
  const { session, signIn, signOut } = sessionAnswered(Response.json(account));
  await signIn(credentials);

  signOut();

  expect(session.getSnapshot()).toEqual({ kind: "signedOut" });
});
