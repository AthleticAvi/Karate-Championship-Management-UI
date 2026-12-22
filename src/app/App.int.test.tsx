import { MemoryRouter, useLocation } from "react-router";
import { expect, test, vi } from "vitest";
import { createStore } from "../data/store.ts";
import { App } from "./App.tsx";
import { createControlSetup } from "./controlSetup.ts";
import { createControlSession } from "./controlSession.ts";
import { renderWithTranslations } from "./testing/renderWithTranslations.tsx";
import { unstoredSettings } from "./testing/settings.ts";

// A stand-in names the control window, whose own tests are in signIn.int.test.tsx.
// https://vitest.dev/guide/mocking/modules
vi.mock("../screens/control/ControlWindow.tsx", () => ({
  ControlWindow: () => <h1>control window</h1>,
}));

function CurrentPath() {
  return <output>{useLocation().pathname}</output>;
}

function renderAt(path: string) {
  const controlSession = createControlSession();
  return renderWithTranslations(
    <MemoryRouter initialEntries={[path]}>
      <App
        controlSession={controlSession}
        controlSetup={createControlSetup(controlSession.client)}
        settings={unstoredSettings()}
        displayedGame={createStore(undefined)}
      />
      <CurrentPath />
    </MemoryRouter>,
  );
}

// display.int.test.tsx shows the display window at /display.
test("route_control_rendersTheControlWindow", async () => {
  const { screen } = await renderAt("/control");

  await expect
    .element(screen.getByRole("heading"))
    .toHaveTextContent("control window");
});

test("route_root_redirectsToTheControlWindow", async () => {
  const { screen } = await renderAt("/");

  await expect
    .element(screen.getByRole("status"))
    .toHaveTextContent("/control");
  await expect
    .element(screen.getByRole("heading"))
    .toHaveTextContent("control window");
});
