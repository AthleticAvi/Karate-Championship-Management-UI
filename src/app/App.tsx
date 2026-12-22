import { Navigate, Route, Routes } from "react-router";
import { defaultSettings } from "../business/settings.ts";
import { createApiClient } from "../gateways/apiClient.ts";
import { listenForChosenGame } from "../gateways/chosenGame.ts";
import { ControlWindow } from "../screens/control/ControlWindow.tsx";
import { DisplayWindow } from "../screens/display/DisplayWindow.tsx";
import { createDisplayedGame } from "./displayedGame.ts";
import { openLiveGame } from "./liveGame.ts";

const client = createApiClient();

// Connects once the display window reads it, so the control window opens nothing here.
const displayedGame = createDisplayedGame({
  openGame: (gameId) => openLiveGame(client, gameId),
  listenForChosenGame,
  // For development and tests: /display?game=<id> shows a game with no control window open.
  firstGameId:
    new URLSearchParams(window.location.search).get("game") ?? undefined,
});

// Every path here needs a matching row in the backend's security configuration, which denies
// any other path.
export function App() {
  return (
    <Routes>
      <Route index element={<Navigate to="/control" replace />} />
      <Route path="control" element={<ControlWindow />} />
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
