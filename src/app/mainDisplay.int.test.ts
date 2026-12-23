import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";

// The entry point again, in a file of its own: it starts once per page, and here at the display's
// address. What is stored is a stand-in, since main.int.test.ts owns the real key.
test("entryPoint_displayWithAThemeOfItsOwnStored_takesThatAndTheCorners", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockReturnValue(
    JSON.stringify({
      theme: "light",
      displayTheme: "dark",
      corners: "square",
      leftSide: "AKA",
    }),
  );
  const address = window.location.href;
  window.history.replaceState(null, "", "/display");
  onTestFinished(() => {
    window.history.replaceState(null, "", address);
    vi.restoreAllMocks();
  });
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);

  await import("./main.tsx");

  // Its other settings are followed, so the stored value was read.
  const aka = page.getByRole("region", { name: "AKA" });
  await expect.element(aka).toBeVisible();
  expect(aka.element().getBoundingClientRect().left).toBe(0);
  const { backgroundColor, colorScheme } = getComputedStyle(
    document.documentElement,
  );
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(document.documentElement).toHaveAttribute("data-corners", "square");
  expect(backgroundColor).toBe("rgb(18, 18, 18)");
  expect(colorScheme).toBe("dark");
});
