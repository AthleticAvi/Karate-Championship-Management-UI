import { useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Account, Credentials } from "../../business/account.ts";
import {
  controlViews,
  type Session,
  type SignInOutcome,
} from "../../business/session.ts";
import type { ReadableStore } from "../../data/store.ts";
import { ControlFrame } from "./ControlFrame.tsx";
import classes from "./ControlWindow.module.css";
import { SignIn } from "./SignIn.tsx";

type ControlWindowProps = {
  readonly session: ReadableStore<Session>;
  readonly signIn: (credentials: Credentials) => Promise<SignInOutcome>;
  readonly signOut: () => void;
};

export function ControlWindow({
  session,
  signIn,
  signOut,
}: ControlWindowProps) {
  const { t } = useTranslation();
  const current = useSyncExternalStore(session.subscribe, session.getSnapshot);
  return (
    <>
      <title>{t("control.title")}</title>
      {current.kind === "signedIn" ? (
        <SignedIn account={current.account} signOut={signOut} />
      ) : (
        <SignIn signIn={signIn} wasRefused={current.kind === "refused"} />
      )}
    </>
  );
}

type SignedInProps = {
  readonly account: Account;
  readonly signOut: () => void;
};

function SignedIn({ account, signOut }: SignedInProps) {
  const { t } = useTranslation();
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
      <h1 className={classes.heading}>{t(`control.views.${view}`)}</h1>
      {view === "scoring" && (
        <p className={classes.empty}>{t("control.noBout")}</p>
      )}
    </ControlFrame>
  );
}
