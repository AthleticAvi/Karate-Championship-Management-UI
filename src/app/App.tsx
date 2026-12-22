import { Navigate, Route, Routes } from "react-router";
import { defaultSettings } from "../business/settings.ts";
import type { ReadableStore } from "../data/store.ts";
import { ControlWindow } from "../screens/control/ControlWindow.tsx";
import { DisplayWindow } from "../screens/display/DisplayWindow.tsx";
import type { ControlScoring } from "../screens/control/scoring/ports.ts";
import type { ControlSetup } from "../screens/control/setup/ports.ts";
import type { ControlSession } from "./controlSession.ts";
import type { DisplayedGame } from "./displayedGame.ts";

type AppProps = {
  readonly controlSession: ControlSession;
  readonly displayedGame: ReadableStore<DisplayedGame | undefined>;
  readonly controlSetup: ControlSetup;
  readonly controlScoring: ControlScoring;
};

// Every path here needs a matching row in the backend's security configuration, which denies
// any other path.
export function App({
  controlSession: { session, signIn, signOut },
  displayedGame,
  controlSetup,
  controlScoring,
}: AppProps) {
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
            settings={defaultSettings}
          />
        }
      />
      <Route
        path="display"
        element={
          <DisplayWindow
            displayedGame={displayedGame}
            settings={defaultSettings}
          />
        }
      />
    </Routes>
  );
}
