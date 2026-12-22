import type { Account, Credentials } from "../business/account.ts";
import type { Session } from "../business/session.ts";
import { createStore, type ReadableStore } from "./store.ts";

export type SessionStore = ReadableStore<Session> & {
  /** Undefined while nobody is signed in. Never part of the snapshot a screen reads. */
  readonly getCredentials: () => Credentials | undefined;
  readonly start: (account: Account, credentials: Credentials) => void;
  readonly end: (kind: "signedOut" | "refused") => void;
};

// The one place credentials are held: this page's memory, so a reload signs out.
export function createSessionStore(): SessionStore {
  const { subscribe, getSnapshot, set } = createStore<Session>({
    kind: "signedOut",
  });
  let held: Credentials | undefined;
  return {
    subscribe,
    getSnapshot,
    getCredentials: () => held,
    start: (account, credentials) => {
      held = credentials;
      set({ kind: "signedIn", account });
    },
    end: (kind) => {
      held = undefined;
      set({ kind });
    },
  };
}
