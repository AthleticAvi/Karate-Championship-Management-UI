import { useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Account, Credentials } from "../../business/account.ts";
import {
  controlViews,
  type Session,
  type SignInOutcome,
} from "../../business/session.ts";
import type { Settings } from "../../business/settings.ts";
import type { ReadableStore } from "../../data/store.ts";
import { ControlFrame } from "./ControlFrame.tsx";
import classes from "./ControlWindow.module.css";
import { SettingsView } from "./SettingsView.tsx";
import { SignIn } from "./SignIn.tsx";

type ControlWindowProps = {
  readonly session: ReadableStore<Session>;
  readonly signIn: (credentials: Credentials) => Promise<SignInOutcome>;
  readonly signOut: () => void;
  readonly settings: Settings;
  readonly onSettingsChange: (change: Partial<Settings>) => void;
};

export function ControlWindow({
  session,
  signIn,
  signOut,
  settings,
  onSettingsChange,
}: ControlWindowProps) {
  const { t } = useTranslation();
  const current = useSyncExternalStore(session.subscribe, session.getSnapshot);
  return (
    <>
      <title>{t("control.title")}</title>
      {current.kind === "signedIn" ? (
        <SignedIn
          account={current.account}
          signOut={signOut}
          settings={settings}
          onSettingsChange={onSettingsChange}
        />
      ) : (
        <SignIn
          signIn={signIn}
          wasRefused={current.kind === "refused"}
          language={settings.language}
          onLanguageChange={(language) => {
            onSettingsChange({ language });
          }}
        />
      )}
    </>
  );
}

type SignedInProps = {
  readonly account: Account;
  readonly signOut: () => void;
  readonly settings: Settings;
  readonly onSettingsChange: (change: Partial<Settings>) => void;
};

function SignedIn({
  account,
  signOut,
  settings,
  onSettingsChange,
}: SignedInProps) {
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
      {view === "settings" && (
        <SettingsView settings={settings} onChange={onSettingsChange} />
      )}
    </ControlFrame>
  );
}
