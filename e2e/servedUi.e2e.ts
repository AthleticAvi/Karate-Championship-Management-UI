import { expect, test } from "./fixtures.ts";

for (const path of ["/control", "/display"]) {
  test(`page_${path}_rendersInArabicRightToLeft`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    // The window's <main> exists only once the script, served from /assets, has rendered it.
    await expect(page.getByRole("main")).toBeAttached();
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });
}

test("display_noGame_drawsEachTextInTheFontOfItsScript", async ({ page }) => {
  await page.goto("/display");
  const side = page.getByRole("region", { name: "AKA" });

  // Only the build can break this: it rewrites :dir() for a target browser without it.
  await expect(side.getByText("AKA")).toHaveCSS(
    "font-family",
    /^"Noto Sans Variable"/,
  );
  await expect(side.getByText("الأحمر")).toHaveCSS(
    "font-family",
    /^"Noto Sans Arabic Variable"/,
  );
});

test("page_root_redirectsToTheControlWindow", async ({ page, baseURL }) => {
  await page.goto("/");

  await expect(page).toHaveURL(new URL("/control", baseURL).href);
  await expect(page.getByRole("main")).toBeAttached();
});

test("page_unlistedPath_isDenied", async ({ request }) => {
  const response = await request.get("/foo");

  expect(response.status()).toBe(401);
});

test("fonts_everyFace_isServed", async ({ page }) => {
  const statuses: number[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "font") {
      statuses.push(response.status());
    }
  });
  await page.goto("/control");

  // The browser fetches only the faces the page's text uses: load the rest too.
  const faces = await page.evaluate(async () => {
    const all = [...document.fonts];
    await Promise.allSettled(all.map((face) => face.load()));
    return all.map((face) => face.status);
  });

  expect(faces.length).toBeGreaterThan(0);
  expect(faces.every((status) => status === "loaded")).toBe(true);
  expect(statuses).toHaveLength(faces.length);
  expect(statuses.every((status) => status === 200)).toBe(true);
});

test("me_suiteAdmin_answersTheAdmin", async ({
  playwright,
  baseURL,
  adminCredentials,
}) => {
  const { username, password } = adminCredentials;
  const api = await playwright.request.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    extraHTTPHeaders: {
      authorization: `Basic ${btoa(`${username}:${password}`)}`,
    },
  });

  try {
    const response = await api.get("/api/v1/me");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ username, role: "ADMIN" });
  } finally {
    await api.dispose();
  }
});
