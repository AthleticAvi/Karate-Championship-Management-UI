import type {
  CreateAccountOutcome,
  DeleteAccountOutcome,
  NewAccount,
} from "../business/account.ts";
import { unexpectedAnswer, type ApiClient } from "./apiClient.ts";

const allPath = "/api/v1/accounts";
const onePath = "/api/v1/accounts/{username}";

export async function createAccount(
  client: ApiClient,
  { username, password, role }: NewAccount,
): Promise<CreateAccountOutcome> {
  const { response } = await client.POST(allPath, {
    body: { username, password, role },
  });
  if (response.ok) {
    return "created";
  }
  switch (response.status) {
    case 400:
      return "refused";
    case 409:
      return "taken";
    default:
      throw unexpectedAnswer(allPath, response, "POST");
  }
}

export async function deleteAccount(
  client: ApiClient,
  username: string,
): Promise<DeleteAccountOutcome> {
  const { response } = await client.DELETE(onePath, {
    params: { path: { username } },
  });
  if (response.ok) {
    return "deleted";
  }
  switch (response.status) {
    case 404:
      return "notFound";
    case 409:
      return "lastAdmin";
    default:
      throw unexpectedAnswer(onePath, response, "DELETE");
  }
}
