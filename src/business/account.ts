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

export type AccountLookup =
  | { readonly kind: "found"; readonly account: Account }
  | { readonly kind: "unauthorized" };
