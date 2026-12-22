import createClient, { type Client, type ClientOptions } from "openapi-fetch";
import type { Credentials } from "../business/account.ts";
import type { paths } from "./apiSchema.ts";

export type ApiClient = Client<paths>;

// No options in the app: same origin, so every path stays relative.
export function createApiClient(options: ClientOptions = {}): ApiClient {
  return createClient<paths>(options);
}

// RFC 7617: base64 of "username:password" in UTF-8, the charset the backend decodes with. btoa
// alone throws on a character above U+00FF, so the UTF-8 bytes go through it one by one, as MDN
// shows. Uint8Array's toBase64 would do it directly, but Node 24, which runs the unit tests, lacks it.
export function basicAuthorization(credentials: Credentials): string {
  const bytes = new TextEncoder().encode(
    `${credentials.username}:${credentials.password}`,
  );
  return `Basic ${btoa(Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(""))}`;
}

/** For an answer a call does not handle: names the id the backend logged it under. */
export function unexpectedAnswer(
  path: string,
  response: Response,
  method = "GET",
): Error {
  return new Error(
    `${method} ${path} answered ${String(response.status)}, correlation id ${response.headers.get("X-Correlation-ID") ?? "none"}`,
  );
}
