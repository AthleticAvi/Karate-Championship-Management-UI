import type { AccountLookup, Credentials } from "../business/account.ts";
import { basicAuthorization, type ApiClient } from "./apiClient.ts";

const path = "/api/v1/me";

export async function getAccount(
  client: ApiClient,
  credentials: Credentials,
): Promise<AccountLookup> {
  const { data, response } = await client.GET(path, {
    headers: { authorization: basicAuthorization(credentials) },
  });
  if (data !== undefined) {
    return {
      kind: "found",
      account: { username: data.username, role: data.role },
    };
  }
  if (response.status === 401) {
    return { kind: "unauthorized" };
  }
  throw new Error(
    `GET ${path} answered ${String(response.status)}, correlation id ${response.headers.get("X-Correlation-ID") ?? "none"}`,
  );
}
