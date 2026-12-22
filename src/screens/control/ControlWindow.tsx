import { Activity, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Account, Credentials } from "../../business/account.ts";
import {
  controlViews,
  mayVoid,
  type Session,
  type SignInOutcome,
} from "../../business/session.ts";
import type { Settings } from "../../business/settings.ts";
import type { ReadableStore } from "../../data/store.ts";
import { ControlFrame } from "./ControlFrame.tsx";
import classes from "./ControlWindow.module.css";
import { Scoring } from "./Scoring.tsx";
import type { ControlScoring } from "./scoring/ports.ts";
import { SettingsView } from "./SettingsView.tsx";
import type { ControlSetup } from "./setup/ports.ts";
import { Setup } from "./setup/Setup.tsx";
import { SignIn } from "./SignIn.tsx";

type ControlWindowProps = {
  readonly session: ReadableStore<Session>;
  readonly signIn: (credentials: Credentials) => Promise<SignInOutcome>;
  readonly signOut: () => void;
  readonly setup: ControlSetup;
  readonly scoring: ControlScoring;
  readonly settings: Settings;
  readonly onSettingsChange: (change: Partial<Settings>) => void;
};

export function ControlWindow({
  session,
  signIn,
  signOut,
  settings,
  onSettingsChange,
  ...views
}: ControlWindowProps) {
  const { t } = useTranslation();
  const current = useSyncExternalStore(session.subscribe, session.getSnapshot);
  return (
    <>
      <title>{t("control.title")}</title>
      {current.kind === "signedIn" ? (
        <SignedIn
          {...views}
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

type SignedInProps = Omit<ControlWindowProps, "session" | "signIn"> & {
  readonly account: Account;
};

function SignedIn({
  account,
  signOut,
  setup,
  scoring,
  settings,
  onSettingsChange,
}: SignedInProps) {
  const { t } = useTranslation();
  const views = controlViews(account.role);
  const [view, setView] = useState(views[0]);
  // The keys work the clock in the scoring view only, so it is not left while the clock runs.
  const unlessRunning = (leave: () => void) => {
    const bout = scoring.bout.getSnapshot();
    if (
      view === "scoring" &&
      bout?.mainClock.getSnapshot()?.isRunning === true
    ) {
      bout.block("clockRunning");
    } else {
      leave();
    }
  };
  return (
    <ControlFrame
      account={account}
      views={views}
      currentView={view}
      onViewChange={(next) => {
        if (next !== view) {
          unlessRunning(() => {
            setView(next);
          });
        }
      }}
      onSignOut={() => {
        unlessRunning(signOut);
      }}
    >
      {view === "scoring" && (
        <Scoring
          bouts={setup.bouts.list}
          chosenBout={setup.chosenBout}
          scoring={scoring}
          settings={settings}
          canVoid={mayVoid(account.role)}
        />
      )}
      {/* Hidden, not unmounted, so a half-typed form and the panel stay between bouts. */}
      {views.includes("admin") && (
        <Activity mode={view === "admin" ? "visible" : "hidden"}>
          <Setup
            setup={setup}
            username={account.username}
            leftSide={settings.leftSide}
            onScore={(boutId) => {
              setup.chosenBout.choose(boutId);
              setView("scoring");
            }}
          />
        </Activity>
      )}
      {view === "settings" && (
        <>
          <h1 className={classes.heading}>{t("control.views.settings")}</h1>
          <SettingsView settings={settings} onChange={onSettingsChange} />
        </>
      )}
    </ControlFrame>
  );
}
