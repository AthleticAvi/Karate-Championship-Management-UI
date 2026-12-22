import type { SetupWorker } from "msw/browser";
import type { HttpHandler } from "msw/http";
import { MemoryRouter } from "react-router";
import { page, userEvent } from "vitest/browser";
import { createStore } from "../../data/store.ts";
import { App } from "../App.tsx";
import { createControlSetup } from "../controlSetup.ts";
import { createControlSession } from "../controlSession.ts";
import "./appStyles.ts";
import { unstoredSettings } from "./settings.ts";
import { renderWithTranslations } from "./renderWithTranslations.tsx";

const start = ["/control"];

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
  const signIn = () => controlSession.signIn({ username, password: "secret" });
  await signIn();
  const settings = unstoredSettings();
  const { screen, translations } = await renderWithTranslations(
    <MemoryRouter initialEntries={start}>
      <App
        controlSession={controlSession}
        controlSetup={createControlSetup(controlSession.client)}
        displayedGame={createStore(undefined)}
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
    /** Opens a section of the setup view. */
    openSection: async (name: string) => {
      await press("الإعداد");
      await press(name);
    },
  };
}
