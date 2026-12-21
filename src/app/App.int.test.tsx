import { MemoryRouter, useLocation } from "react-router";
import { expect, test, vi } from "vitest";
import { App } from "./App.tsx";
import { createControlSession } from "./controlSession.ts";
import { renderWithTranslations } from "./testing/renderWithTranslations.tsx";

// Both windows render an empty <main> until the design arrives, so each is replaced by a stand-in
// that names it. https://vitest.dev/guide/mocking/modules
/* eslint-disable @typescript-eslint/naming-convention -- a stand-in keeps the component's export name. */
vi.mock("../screens/control/ControlWindow.tsx", () => ({
  ControlWindow: () => <h1>control window</h1>,
}));
vi.mock("../screens/display/DisplayWindow.tsx", () => ({
  DisplayWindow: () => <h1>display window</h1>,
}));
/* eslint-enable @typescript-eslint/naming-convention */

function CurrentPath() {
  return <output>{useLocation().pathname}</output>;
}

function renderAt(path: string) {
  return renderWithTranslations(
    <MemoryRouter initialEntries={[path]}>
      <App controlSession={createControlSession()} />
      <CurrentPath />
    </MemoryRouter>,
  );
}

test.each([
  ["/control", "control window"],
  ["/display", "display window"],
])("route_%s_rendersItsWindow", async (path, window) => {
  const { screen } = await renderAt(path);

  await expect.element(screen.getByRole("heading")).toHaveTextContent(window);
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
