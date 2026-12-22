import type { SetupWorker } from "msw/browser";
import type { HttpHandler } from "msw/http";
import { MemoryRouter } from "react-router";
import { page, userEvent } from "vitest/browser";
import "../../design-system/base.css";
import "../../design-system/roles.css";
import "../theme.css";
import "../page.css";
import { App } from "../App.tsx";
import { createControlSetup } from "../controlSetup.ts";
import { createControlSession } from "../controlSession.ts";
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
  const { screen, translations } = await renderWithTranslations(
    <MemoryRouter initialEntries={start}>
      <App
        controlSession={controlSession}
        controlSetup={createControlSetup(controlSession.client)}
      />
    </MemoryRouter>,
  );
  const press = (name: string) =>
    userEvent.click(screen.getByRole("button", { name, exact: true }));
  return {
    screen,
    translations,
    controlSession,
    signIn,
    press,
    /** Opens a section of the setup view. */
    openSection: async (name: string) => {
      await press("الإعداد");
      await press(name);
    },
  };
}
