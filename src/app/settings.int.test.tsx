import { http, HttpResponse } from "msw/http";
import { sse } from "msw/sse";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";
import { noCues } from "../business/cues.ts";
import { createStore } from "../data/store.ts";
import { createApiClient } from "../gateways/apiClient.ts";
import { aGameView, aSideView } from "../gateways/gameViewFixture.ts";
import { createStoredSettings } from "../gateways/storedSettings.ts";
import { App } from "./App.tsx";
import { controlParts } from "./testing/controlParts.ts";
import { createControlSession } from "./controlSession.ts";
import { openLiveGame } from "./liveGame.ts";
import {
  createRunTimeSettings,
  followSettingsLanguage,
  followSettingsLook,
} from "./runTimeSettings.ts";
import "./testing/appStyles.ts";
import { test } from "./testing/network.ts";
import { renderWithTranslations } from "./testing/renderWithTranslations.tsx";

// The settings with real storage, under a key of this file's own: other test files run beside it
// on the same origin.
const key = "test.settings";

beforeEach(() => {
  window.localStorage.removeItem(key);
});

// A second document of this origin: what it writes reaches this one as the other window's does,
// through the storage event, which never fires in the document that wrote.
function openOtherWindow() {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  onTestFinished(() => {
    frame.remove();
  });
  const storage = frame.contentWindow?.localStorage;
  if (storage === undefined) {
    throw new Error("The frame has no storage");
  }
  return {
    write: (value: unknown) => {
      storage.setItem(
        key,
        typeof value === "string" ? value : JSON.stringify(value),
      );
    },
    read: () => JSON.parse(storage.getItem(key) ?? "null") as unknown,
  };
}

async function openWindow(path: "/control" | "/display") {
  await page.viewport(1366, 768);
  const settings = createRunTimeSettings(createStoredSettings({ key }));
  onTestFinished(settings.close);
  const client = createApiClient();
  const displayed = {
    gameId: "game-7",
    cues: createStore(noCues),
    ...openLiveGame(client, "game-7"),
  };
  onTestFinished(displayed.close);
  const controlSession = createControlSession();
  const { screen, translations } = await renderWithTranslations(
    <MemoryRouter initialEntries={[path]}>
      <App
        controlSession={controlSession}
        {...controlParts(controlSession)}
        displayedGame={createStore(path === "/display" ? displayed : undefined)}
        settings={settings}
      />
    </MemoryRouter>,
  );
  onTestFinished(followSettingsLanguage(settings, translations));
  onTestFinished(
    followSettingsLook(
      settings,
      path === "/control" ? "control" : "display",
      document.documentElement,
    ),
  );
  return { screen, settings, controlSession };
}

function signedInAs(role: "ADMIN" | "SCOREKEEPER") {
  return [
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "someone", role }),
    ),
  ];
}

/** The control window's own theme, and not the display's. */
function themeField(screen: Awaited<ReturnType<typeof openWindow>>["screen"]) {
  return screen.getByRole("combobox", { name: /^مظهر لوحة التحكم/ });
}

function game(clockMs: number) {
  return [
    http.get("/api/v1/kumite-games/game-7", () =>
      HttpResponse.json(
        aGameView({
          aka: aSideView({ total: 7 }),
          mainClock: { running: false, remainingMs: clockMs },
        }),
      ),
    ),
    sse("/api/v1/kumite-games/game-7/changes", () => undefined),
  ];
}

function sidesOnScreen() {
  return [...document.querySelectorAll("section[data-side]")]
    .map((half) => ({
      side: half.getAttribute("data-side"),
      x: half.getBoundingClientRect().x,
    }))
    .toSorted((a, b) => a.x - b.x)
    .map(({ side }) => side);
}

test("display_cleanStart_followsTheDefaults", async ({ network }) => {
  network.use(...game(16_000));

  const { screen } = await openWindow("/display");

  await expect.element(screen.getByRole("timer")).toHaveTextContent("0:16");
  await expect
    .element(screen.getByRole("timer"))
    .toHaveAttribute("data-near-end", "false");
  expect(sidesOnScreen()).toEqual(["AO", "AKA"]);
  expect(document.documentElement).toHaveAttribute("lang", "ar");
  expect(document.documentElement).toHaveAttribute("dir", "rtl");
});

test("display_otherWindowChangesEachSetting_followsEachAtOnce", async ({
  network,
}) => {
  network.use(...game(16_000));
  const { screen } = await openWindow("/display");
  const timer = screen.getByRole("timer");
  await expect.element(timer).toHaveTextContent("0:16");
  const other = openOtherWindow();

  other.write({ nearEndMs: 20_000 });
  await expect.element(timer).toHaveAttribute("data-near-end", "true");

  other.write({ leftSide: "AKA" });
  await expect.poll(sidesOnScreen).toEqual(["AKA", "AO"]);

  other.write({ digits: "easternArabic" });
  await expect.element(timer).toHaveTextContent("٠:١٦");

  other.write({ language: "en" });
  await expect.element(screen.getByText("Red")).toBeVisible();
  expect(document.documentElement).toHaveAttribute("lang", "en");
  expect(document.documentElement).toHaveAttribute("dir", "ltr");
});

test("display_storedValueNotValid_fallsBackFieldByField", async ({
  network,
}) => {
  network.use(...game(16_000));
  const other = openOtherWindow();
  other.write({ nearEndMs: "soon", leftSide: "AKA", language: "fr" });

  const { screen } = await openWindow("/display");

  await expect.element(screen.getByRole("timer")).toHaveTextContent("0:16");
  await expect
    .element(screen.getByRole("timer"))
    .toHaveAttribute("data-near-end", "false");
  expect(sidesOnScreen()).toEqual(["AKA", "AO"]);
  expect(document.documentElement).toHaveAttribute("lang", "ar");

  other.write("{ not json");
  await expect.poll(sidesOnScreen).toEqual(["AO", "AKA"]);
});

test("settingsView_scorekeeperChoosesEach_storesItForTheOtherWindow", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "keeper", role: "SCOREKEEPER" }),
    ),
  );
  const { screen, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  const other = openOtherWindow();

  await userEvent.click(screen.getByRole("radio", { name: /AKA/ }));
  await userEvent.click(screen.getByRole("radio", { name: /مشرقية/ }));
  await userEvent.selectOptions(themeField(screen), "فاتح");
  await userEvent.click(screen.getByRole("radio", { name: "قائمة" }));
  await userEvent.fill(screen.getByRole("spinbutton"), "30");
  await userEvent.keyboard("{Enter}");
  await userEvent.click(screen.getByRole("radio", { name: "English" }));

  expect(other.read()).toEqual({
    nearEndMs: 30_000,
    leftSide: "AKA",
    language: "en",
    digits: "easternArabic",
    theme: "light",
    displayTheme: "refined",
    corners: "square",
  });
  await expect
    .element(screen.getByRole("group", { name: "Language" }))
    .toBeVisible();
  await expect
    .element(screen.getByRole("radio", { name: /AKA/ }))
    .toBeChecked();
});

/** The themes there are, by their names in Arabic. */
const themeNames = [
  "الحالي المحسّن",
  "لافتة الصالة",
  "داكن",
  "فاتح",
  "العلامة",
  "رقم القميص",
  "الحزام",
];

test("settingsView_scorekeeper_isNotShownTheDisplaysTheme", async ({
  network,
}) => {
  network.use(...signedInAs("SCOREKEEPER"));
  const other = openOtherWindow();
  other.write({ displayTheme: "dark" });
  const { screen, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));

  await expect.element(themeField(screen)).toBeVisible();
  expect(screen.getByRole("combobox").elements()).toHaveLength(1);
  expect(document.body.textContent).not.toContain("شاشة العرض");

  // What else they choose leaves it as it was.
  await userEvent.selectOptions(themeField(screen), "فاتح");
  expect(other.read()).toMatchObject({ theme: "light", displayTheme: "dark" });
});

test("settingsView_adminChoosesTheDisplaysTheme_storesItAndKeepsTheWindowsOwn", async ({
  network,
}) => {
  network.use(...signedInAs("ADMIN"));
  const { screen, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "admin", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  const field = screen.getByRole("combobox", { name: /^مظهر شاشة العرض/ });
  await expect.element(field).toHaveDisplayValue("الحالي المحسّن");
  expect(
    [...field.element().querySelectorAll("option")].map(
      ({ textContent }) => textContent,
    ),
  ).toEqual(themeNames);

  await userEvent.selectOptions(field, "داكن");

  expect(openOtherWindow().read()).toMatchObject({
    theme: "refined",
    displayTheme: "dark",
  });
  expect(document.documentElement).toHaveAttribute("data-theme", "refined");
  await expect.element(themeField(screen)).toHaveDisplayValue("الحالي المحسّن");
});

test("display_themeChosen_followsItsOwnAtOnceAndAnUnknownNameIsTheDefault", async ({
  network,
}) => {
  network.use(...game(16_000));
  const { screen } = await openWindow("/display");
  const timer = screen.getByRole("timer");
  await expect.element(timer).toBeVisible();
  const look = () => {
    const { fontFamily, fontSize } = getComputedStyle(timer.element());
    return [
      document.documentElement.getAttribute("data-theme"),
      fontFamily.split(",")[0],
      fontSize,
    ];
  };
  const refined = ["refined", '"Alexandria Digits Variable"', "300px"];
  const dark = ["dark", '"Noto Sans Arabic Variable"', "340px"];
  const other = openOtherWindow();
  expect(look()).toEqual(refined);

  other.write({ theme: "light", displayTheme: "dark" });
  await expect.poll(look).toEqual(dark);

  other.write({ theme: "light", displayTheme: "neon" });
  await expect.poll(look).toEqual(refined);
});

test("display_themeChanged_fitsTheNamesAnew", async ({ network }) => {
  const name = "عبد الرحمن عبد العزيز الشناوي";
  network.use(
    http.get("/api/v1/kumite-games/game-7", () =>
      HttpResponse.json(
        aGameView({
          aka: aSideView({
            athlete: { id: "athlete-1", name, known: true },
          }),
        }),
      ),
    ),
    sse("/api/v1/kumite-games/game-7/changes", () => undefined),
  );
  const { screen, settings } = await openWindow("/display");
  const lines = () =>
    screen.getByText(name).element().getAttribute("data-lines");
  // Too wide for one line in the wide font only.
  await expect.poll(lines).toBe("two");

  settings.change({ displayTheme: "dark" });

  await expect.poll(lines).toBeNull();
});

test("settingsView_lightChosen_appliesAtOnceAndHoldsOnTheSignInPage", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "keeper", role: "SCOREKEEPER" }),
    ),
  );
  const root = getComputedStyle(document.documentElement);
  const { screen, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  await expect.element(themeField(screen)).toHaveDisplayValue("الحالي المحسّن");
  expect(root.backgroundColor).toBe("rgb(18, 18, 18)");
  expect(root.colorScheme).toBe("dark");

  await userEvent.selectOptions(themeField(screen), "فاتح");

  expect(root.backgroundColor).toBe("rgb(243, 245, 248)");
  expect(root.colorScheme).toBe("light");
  controlSession.signOut();
  const field = screen.getByLabelText("اسم المستخدم");
  await expect.element(field).toBeVisible();
  expect(getComputedStyle(field.element()).color).toBe("rgb(20, 24, 29)");
});

test("settingsView_warningNotAWholeNumberInRange_saysSoAndKeepsTheOld", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "keeper", role: "SCOREKEEPER" }),
    ),
  );
  const { screen, settings, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  const field = screen.getByRole("spinbutton");

  await userEvent.fill(field, "0");

  await expect.element(field).toBeInvalid();
  await expect
    .element(field)
    .toHaveAccessibleDescription("يلزم إدخال عدد صحيح من الثواني بين 1 و600.");
  expect(settings.getSnapshot().nearEndMs).toBe(15_000);
});

test("settingsView_everyChoiceAndField_isAtLeastTheSmallestTarget", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "keeper", role: "SCOREKEEPER" }),
    ),
  );
  const { screen, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  await expect.element(screen.getByRole("spinbutton")).toBeVisible();

  // A radio is clicked anywhere on its label.
  const targets = [...document.querySelectorAll("label:has(input[type=radio])")]
    .concat(screen.getByRole("spinbutton").element())
    .concat([...document.querySelectorAll("select")])
    .map((target) => target.getBoundingClientRect().height);

  expect(targets).toHaveLength(10);
  expect(targets.filter((height) => height < 44)).toEqual([]);
});

test("settingsView_warningBeingTyped_appliesOnlyOnLeavingTheField", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "keeper", role: "SCOREKEEPER" }),
    ),
  );
  const { screen, settings, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  const field = screen.getByRole("spinbutton");

  await userEvent.fill(field, "");
  await userEvent.type(field, "700");
  await userEvent.tab();

  expect(settings.getSnapshot().nearEndMs).toBe(15_000);
  await expect.element(field).toHaveValue(700);

  await userEvent.fill(field, "45");
  expect(settings.getSnapshot().nearEndMs).toBe(15_000);
  await userEvent.tab();
  expect(settings.getSnapshot().nearEndMs).toBe(45_000);
});

test("settingsView_warningChangedByAnotherWindow_showsIt", async ({
  network,
}) => {
  network.use(
    http.get("/api/v1/me", () =>
      HttpResponse.json({ username: "keeper", role: "SCOREKEEPER" }),
    ),
  );
  const { screen, controlSession } = await openWindow("/control");
  await controlSession.signIn({ username: "keeper", password: "a-secret" });
  await userEvent.click(screen.getByRole("button", { name: "الخيارات" }));
  await expect.element(screen.getByRole("spinbutton")).toHaveValue(15);

  openOtherWindow().write({ nearEndMs: 30_000 });

  await expect.element(screen.getByRole("spinbutton")).toHaveValue(30);
});
