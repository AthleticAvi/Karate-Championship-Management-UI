import type { ClientOptions } from "openapi-fetch";
import type { Credentials } from "../business/account.ts";
import {
  basicAuthorization,
  createApiClient,
  type ApiClient,
} from "./apiClient.ts";

/** Whose credentials the requests carry. */
export type Caller = {
  /** Undefined while nobody is signed in: the request then goes without credentials. */
  readonly getCredentials: () => Credentials | undefined;
  /** The backend refused the credentials `getCredentials` still gives. */
  readonly onRefused: () => void;
};

/**
 * A client whose every request carries the caller's credentials, read as it is sent. A request
 * that brings its own `authorization`, such as a sign-in, keeps it.
 */
export function createAuthorizedClient(
  caller: Caller,
  options: ClientOptions = {},
): ApiClient {
  const client = createApiClient(options);
  // https://openapi-ts.dev/openapi-fetch/middleware-auth
  client.use({
    onRequest: ({ request }) => {
      const credentials = caller.getCredentials();
      if (credentials !== undefined && !request.headers.has("authorization")) {
        request.headers.set("authorization", basicAuthorization(credentials));
      }
    },
    onResponse: ({ request, response }) => {
      const credentials = caller.getCredentials();
      // A late answer to a session that has ended says nothing about the one after it.
      if (
        response.status === 401 &&
        credentials !== undefined &&
        request.headers.get("authorization") === basicAuthorization(credentials)
      ) {
        caller.onRefused();
      }
    },
  });
  return client;
}
