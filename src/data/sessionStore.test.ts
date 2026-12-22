import { expect, test } from "vitest";
import { createSessionStore } from "./sessionStore.ts";

const account = { username: "keeper", role: "SCOREKEEPER" } as const;
const credentials = { username: "keeper", password: "a-secret" };

test("sessionStore_new_isSignedOutWithNoCredentials", () => {
  const store = createSessionStore();

  expect(store.getSnapshot()).toEqual({ kind: "signedOut" });
  expect(store.getCredentials()).toBeUndefined();
});

test("start_always_holdsTheCredentialsOutsideTheSnapshot", () => {
  const store = createSessionStore();

  store.start(account, credentials);

  expect(store.getSnapshot()).toEqual({ kind: "signedIn", account });
  expect(store.getCredentials()).toEqual(credentials);
});

test.each(["signedOut", "refused"] as const)(
  "end_%s_forgetsTheCredentialsAndSaysWhy",
  (kind) => {
    const store = createSessionStore();
    store.start(account, credentials);

    store.end(kind);

    expect(store.getSnapshot()).toEqual({ kind });
    expect(store.getCredentials()).toBeUndefined();
  },
);
