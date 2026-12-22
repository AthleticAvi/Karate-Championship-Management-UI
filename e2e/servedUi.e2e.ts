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

test.describe("a light and square look stored", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "kumite.settings",
        JSON.stringify({ theme: "light", corners: "square" }),
      );
      // When the page first drew a frame, and when it took the look on. The browser's own mark of the
      // first paint leaves out one that is only a background, which is what would flash.
      requestAnimationFrame(() => {
        performance.mark("frame");
      });
      const observer = new MutationObserver(() => {
        if (document.documentElement.dataset.theme !== undefined) {
          performance.mark("look");
          observer.disconnect();
        }
      });
      observer.observe(document, { subtree: true, attributes: true });
    });
  });

  // Only the build can break this: it is the script's tag that holds the paint back.
  test("control_reload_hasTheLookFromTheFirstPaint", async ({ page }) => {
    // A script slow enough for a paint to come before it, if one could.
    await page.route("**/assets/index-*.js", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.goto("/control");

    for (const load of ["first", "again"]) {
      const html = page.locator("html");
      await expect(page.getByRole("textbox").first()).toBeVisible();
      await expect(html).toHaveCSS("background-color", "rgb(243, 245, 248)");
      await expect(html).toHaveAttribute("data-corners", "square");
      const [look, frame] = await page.evaluate(() =>
        ["look", "frame"].map(
          (name) => performance.getEntriesByName(name)[0]?.startTime,
        ),
      );
      expect(look, load).toBeGreaterThan(0);
      expect(frame, load).toBeGreaterThan(look ?? Infinity);
      await page.reload();
    }
  });

  test("display_takesTheCornersAndStaysDark", async ({ page }) => {
    await page.goto("/display");
    const html = page.locator("html");

    await expect(page.getByRole("region", { name: "AKA" })).toBeVisible();
    await expect(html).toHaveAttribute("data-corners", "square");
    await expect(html).toHaveCSS("background-color", "rgb(18, 18, 18)");
    await expect(html).toHaveCSS("color-scheme", "dark");
  });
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
