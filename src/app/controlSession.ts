import type { Credentials } from "../business/account.ts";
import type { Session, SignInOutcome } from "../business/session.ts";
import { createSessionStore } from "../data/sessionStore.ts";
import type { ReadableStore } from "../data/store.ts";
import { getAccount } from "../gateways/account.ts";
import type { ApiClient } from "../gateways/apiClient.ts";
import { createAuthorizedClient } from "../gateways/authorizedClient.ts";

export type ControlSession = {
  readonly session: ReadableStore<Session>;
  readonly signIn: (credentials: Credentials) => Promise<SignInOutcome>;
  readonly signOut: () => void;
  /** Sends the signed-in user's credentials; a 401 to them ends the session. */
  readonly client: ApiClient;
};

/** The control window's sign-in, in this page's memory only. */
export function createControlSession(): ControlSession {
  const store = createSessionStore();
  const client = createAuthorizedClient({
    getCredentials: store.getCredentials,
    onRefused: () => {
      store.end("refused");
    },
  });
  return {
    session: { subscribe: store.subscribe, getSnapshot: store.getSnapshot },
    client,
    signIn: async (credentials) => {
      try {
        const lookup = await getAccount(client, credentials);
        if (lookup.kind === "unauthorized") {
          return "refused";
        }
        store.start(lookup.account, credentials);
        return "signedIn";
      } catch (error) {
        // It names the status and the correlation id, never the credentials.
        console.error(error);
        return "unavailable";
      }
    },
    signOut: () => {
      store.end("signedOut");
    },
  };
}
