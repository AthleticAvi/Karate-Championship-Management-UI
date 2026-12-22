import { useSyncExternalStore } from "react";
import { Navigate, Route, Routes } from "react-router";
import type { ReadableStore } from "../data/store.ts";
import { ControlWindow } from "../screens/control/ControlWindow.tsx";
import { DisplayWindow } from "../screens/display/DisplayWindow.tsx";
import type { ControlScoring } from "../screens/control/scoring/ports.ts";
import type { ControlSetup } from "../screens/control/setup/ports.ts";
import type { ControlSession } from "./controlSession.ts";
import type { DisplayedGame } from "./displayedGame.ts";
import type { SettingsStore } from "./runTimeSettings.ts";

type AppProps = {
  readonly controlSession: ControlSession;
  readonly displayedGame: ReadableStore<DisplayedGame | undefined>;
  readonly controlSetup: ControlSetup;
  readonly controlScoring: ControlScoring;
  readonly settings: SettingsStore;
};

// Every path here needs a matching row in the backend's security configuration, which denies
// any other path.
export function App({
  controlSession: { session, signIn, signOut },
  displayedGame,
  controlSetup,
  controlScoring,
  settings: { subscribe, getSnapshot, change },
}: AppProps) {
  const settings = useSyncExternalStore(subscribe, getSnapshot);
  return (
    <Routes>
      <Route index element={<Navigate to="/control" replace />} />
      <Route
        path="control"
        element={
          <ControlWindow
            session={session}
            signIn={signIn}
            signOut={signOut}
            setup={controlSetup}
            scoring={controlScoring}
            settings={settings}
            onSettingsChange={change}
          />
        }
      />
      <Route
        path="display"
        element={
          <DisplayWindow displayedGame={displayedGame} settings={settings} />
        }
      />
    </Routes>
  );
}
