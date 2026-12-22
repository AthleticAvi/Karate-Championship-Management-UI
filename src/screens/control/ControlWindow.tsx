import { Activity, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Account, Credentials } from "../../business/account.ts";
import {
  controlViews,
  type Session,
  type SignInOutcome,
} from "../../business/session.ts";
import type { ReadableStore } from "../../data/store.ts";
import { ControlFrame } from "./ControlFrame.tsx";
import { Scoring } from "./Scoring.tsx";
import type { ControlSetup } from "./setup/ports.ts";
import { Setup } from "./setup/Setup.tsx";
import { SignIn } from "./SignIn.tsx";

type ControlWindowProps = {
  readonly session: ReadableStore<Session>;
  readonly signIn: (credentials: Credentials) => Promise<SignInOutcome>;
  readonly signOut: () => void;
  readonly setup: ControlSetup;
};

export function ControlWindow({
  session,
  signIn,
  signOut,
  setup,
}: ControlWindowProps) {
  const { t } = useTranslation();
  const current = useSyncExternalStore(session.subscribe, session.getSnapshot);
  return (
    <>
      <title>{t("control.title")}</title>
      {current.kind === "signedIn" ? (
        <SignedIn account={current.account} signOut={signOut} setup={setup} />
      ) : (
        <SignIn signIn={signIn} wasRefused={current.kind === "refused"} />
      )}
    </>
  );
}

type SignedInProps = {
  readonly account: Account;
  readonly signOut: () => void;
  readonly setup: ControlSetup;
};

function SignedIn({ account, signOut, setup }: SignedInProps) {
  const views = controlViews(account.role);
  const [view, setView] = useState(views[0]);
  return (
    <ControlFrame
      account={account}
      views={views}
      currentView={view}
      onViewChange={setView}
      onSignOut={signOut}
    >
      {view === "scoring" && (
        <Scoring bouts={setup.bouts.list} chosenBout={setup.chosenBout} />
      )}
      {/* Hidden, not unmounted, so a half-typed form and the panel stay between bouts. */}
      {views.includes("admin") && (
        <Activity mode={view === "admin" ? "visible" : "hidden"}>
          <Setup
            setup={setup}
            username={account.username}
            onScore={(boutId) => {
              setup.chosenBout.choose(boutId);
              setView("scoring");
            }}
          />
        </Activity>
      )}
    </ControlFrame>
  );
}
