import type { SetupWorker } from "msw/browser";
import type { HttpHandler } from "msw/http";
import type { MiddlewareCallbackParams } from "openapi-fetch";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createStore } from "../../data/store.ts";
import { App } from "../App.tsx";
import { controlParts } from "./controlParts.ts";
import { createControlSession } from "../controlSession.ts";
import "./appStyles.ts";
import { followSettingsLook } from "../runTimeSettings.ts";
import { unstoredSettings } from "./settings.ts";
import { renderWithTranslations } from "./renderWithTranslations.tsx";

const start = ["/control"];
const noGame = createStore(undefined);

/** The control window as the page builds it, signed in, with this championship behind it. */
export async function openControlWindow(
  network: SetupWorker,
  championship: { readonly handlers: readonly HttpHandler[] },
  username: "admin" | "keeper" = "admin",
) {
  network.use(...championship.handlers);
  // The laptop the control window runs on.
  await page.viewport(1366, 768);
  const controlSession = createControlSession();
  // This window's own reads: one left over from an earlier test goes through that test's client.
  let gameReads = 0;
  const countRead = (by: number) => {
    return ({ request, schemaPath }: MiddlewareCallbackParams) => {
      if (request.method === "GET" && schemaPath === "/api/v1/kumite-games") {
        gameReads += by;
      }
    };
  };
  controlSession.client.use({
    onRequest: countRead(1),
    onResponse: countRead(-1),
    onError: countRead(-1),
  });
  const signIn = () => controlSession.signIn({ username, password: "secret" });
  await signIn();
  const settings = unstoredSettings();
  onTestFinished(
    followSettingsLook(settings, "control", document.documentElement),
  );
  const { screen, translations } = await renderWithTranslations(
    <MemoryRouter initialEntries={start}>
      <App
        controlSession={controlSession}
        {...controlParts(controlSession)}
        displayedGame={noGame}
        settings={settings}
      />
    </MemoryRouter>,
  );
  const press = (name: string) =>
    userEvent.click(screen.getByRole("button", { name, exact: true }));
  return {
    screen,
    translations,
    controlSession,
    settings,
    signIn,
    press,
    /**
     * Waits until no read of the games is on its way. A screen shows the games read before while
     * it reads them again, so wait for this before changing them.
     */
    gamesListed: () => expect.poll(() => gameReads).toBe(0),
    /** Opens a section of the setup view. */
    openSection: async (name: string) => {
      await press("الإعداد");
      await press(name);
    },
  };
}
