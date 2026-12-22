import type { Account, Role } from "./account.ts";

// Who is signed in to the control window, and what they may see there.

export type Session =
  | { readonly kind: "signedOut" }
  // The backend refused the credentials of a session that had started.
  | { readonly kind: "refused" }
  | { readonly kind: "signedIn"; readonly account: Account };

/** `unavailable`: the backend did not answer whether the credentials are right. */
export type SignInOutcome = "signedIn" | "refused" | "unavailable";

export type ControlView = "scoring" | "admin" | "settings";

/** The views of the control window a role may open, the one it starts on first. */
export function controlViews(
  role: Role,
): readonly [ControlView, ...ControlView[]] {
  switch (role) {
    case "SCOREKEEPER":
      return ["scoring", "settings"];
    case "ADMIN":
      return ["scoring", "admin", "settings"];
  }
}
