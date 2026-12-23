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

/**
 * Closing a bout without a result and reopening an approved one are an Admin's: the backend refuses
 * a scorekeeper.
 */
export function mayOverrule(role: Role): boolean {
  switch (role) {
    case "SCOREKEEPER":
      return false;
    case "ADMIN":
      return true;
  }
}

/** What the audience sees is an Admin's to choose. The settings never reach the backend. */
export function mayChooseDisplayTheme(role: Role): boolean {
  switch (role) {
    case "SCOREKEEPER":
      return false;
    case "ADMIN":
      return true;
  }
}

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
