// Who the caller is, as the backend's "who am I" answers it.

export type Role = "SCOREKEEPER" | "ADMIN";

export type Account = {
  readonly username: string;
  readonly role: Role;
};

export type Credentials = {
  readonly username: string;
  readonly password: string;
};

export type NewAccount = Credentials & { readonly role: Role };

export type CreateAccountOutcome =
  "created" | "taken" | "refused" | "unavailable";

export type DeleteAccountOutcome =
  "deleted" | "notFound" | "lastAdmin" | "unavailable";

export type AccountLookup =
  | { readonly kind: "found"; readonly account: Account }
  | { readonly kind: "unauthorized" };

// The backend's rules for a new account, in its API description.
const usernamePattern = /^[A-Za-z0-9._-]{1,64}$/;
const longestPassword = 72;

export function usernameProblem(
  username: string,
): "missing" | "invalid" | undefined {
  if (username === "") {
    return "missing";
  }
  return usernamePattern.test(username) ? undefined : "invalid";
}

export function passwordProblem(
  password: string,
): "missing" | "tooLong" | undefined {
  if (password.trim() === "") {
    return "missing";
  }
  return new TextEncoder().encode(password).length > longestPassword
    ? "tooLong"
    : undefined;
}
