import { http, HttpResponse } from "msw/http";
import { sse } from "msw/sse";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished } from "vitest";
import { createApiClient } from "../gateways/apiClient.ts";
import {
  displayChannelName,
  listenForChosenGame,
  type DisplayMessage,
} from "../gateways/chosenGame.ts";
import { aGameView, aSideView } from "../gateways/gameViewFixture.ts";
import { App } from "./App.tsx";
import { controlParts } from "./testing/controlParts.ts";
import { createControlSession } from "./controlSession.ts";
import { createDisplayedGame } from "./displayedGame.ts";
import { cueClock, openLiveGame } from "./liveGame.ts";
import "./testing/appStyles.ts";
import { test } from "./testing/network.ts";
import { renderWithTranslations } from "./testing/renderWithTranslations.tsx";
import { unstoredSettings } from "./testing/settings.ts";

// The display window as the app wires it, with the control window's end of the channel here.
test("display_controlWindowChoosesAGame_showsItInsteadOfTheIdleBoard", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/kumite-games/game-7", () =>
      HttpResponse.json(aGameView({ aka: aSideView({ total: 7 }) })),
    ),
    sse("/api/v1/kumite-games/game-7/changes", () => undefined),
  );
  const control = new BroadcastChannel(displayChannelName);
  onTestFinished(() => {
    control.close();
  });
  const controlSession = createControlSession();
  const { screen } = await renderWithTranslations(
    <StrictMode>
      <MemoryRouter initialEntries={["/display"]}>
        <App
          controlSession={controlSession}
          {...controlParts(controlSession)}
          settings={unstoredSettings()}
          displayedGame={createDisplayedGame({
            openGame: (gameId) => openLiveGame(createApiClient(), gameId),
            listenForChosenGame,
            cueClock,
            cueTiming: { bannerMs: 2500, bannerMinMs: 1000 },
            firstGameId: undefined,
          })}
        />
      </MemoryRouter>
    </StrictMode>,
  );
  await expect
    .element(screen.getByRole("region", { name: "AKA" }))
    .toBeVisible();
  await expect.element(screen.getByRole("timer")).not.toBeInTheDocument();

  control.postMessage({
    kind: "showGame",
    gameId: "game-7",
  } satisfies DisplayMessage);

  await expect.element(screen.getByRole("timer")).toHaveTextContent("3:00");
  await expect
    .element(
      screen
        .getByRole("region", { name: "AKA" })
        .getByText("7", { exact: true }),
    )
    .toBeVisible();
});
