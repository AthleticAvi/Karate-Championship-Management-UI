import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../design-system/base.css";
import "../design-system/roles.css";
import "./theme.css";
import "./page.css";
import { createStore } from "../data/store.ts";
import { App } from "./App.tsx";
import { createControlSetup } from "./controlSetup.ts";
import { createControlSession } from "./controlSession.ts";
import { aPage } from "./testing/championshipFixture.ts";
import { test as base } from "./testing/network.ts";
import { followSettingsLanguage } from "./runTimeSettings.ts";
import { renderWithTranslations } from "./testing/renderWithTranslations.tsx";
import { unstoredSettings } from "./testing/settings.ts";

// The control window as the page builds it, from the form to the request.

const password = "a-secret";
const accounts = [
  { username: "keeper", role: "SCOREKEEPER" },
  { username: "admin", role: "ADMIN" },
] as const;

// The backend's "who am I", which knows the two accounts by their Basic header.
const me = http.get("/api/v1/me", ({ request }) => {
  const account = accounts.find(
    ({ username }) =>
      request.headers.get("authorization") ===
      `Basic ${btoa(`${username}:${password}`)}`,
  );
  return account === undefined
    ? new HttpResponse(null, { status: 401 })
    : HttpResponse.json(account);
});
// The bouts and athletes the views read once someone is signed in: none.
const noLists = ["kumite-games", "athletes"].map((list) =>
  http.get(`/api/v1/${list}`, () => HttpResponse.json(aPage([]))),
);
const refuseAll = http.get(
  "/api/v1/me",
  () => new HttpResponse(null, { status: 401 }),
);

const test = base.extend("lists", { auto: true }, ({ network }) => {
  network.use(...noLists);
  return noLists;
});

async function openControlWindow() {
  // The laptop the control window runs on.
  await page.viewport(1366, 768);
  const controlSession = createControlSession();
  const settings = unstoredSettings();
  const { screen, translations } = await renderWithTranslations(
    <MemoryRouter initialEntries={["/control"]}>
      <App
        controlSession={controlSession}
        controlSetup={createControlSetup(controlSession.client)}
        displayedGame={createStore(undefined)}
        settings={settings}
      />
    </MemoryRouter>,
  );
  followSettingsLanguage(settings, translations);
  const username = screen.getByLabelText("اسم المستخدم");
  const passwordField = screen.getByLabelText("كلمة المرور");
  const submit = screen.getByRole("button", { name: "تسجيل الدخول" });
  return {
    screen,
    controlSession,
    username,
    password: passwordField,
    submit,
    signInAs: async (name: string, secret = password) => {
      await userEvent.fill(username, name);
      await userEvent.fill(passwordField, secret);
      await userEvent.click(submit);
    },
  };
}

test("signIn_goodCredentialsByKeyboard_opensTheControlWindow", async ({
  network,
}) => {
  network.use(me);
  const { screen, username } = await openControlWindow();
  await expect.element(username).toHaveFocus();

  await userEvent.keyboard("keeper{Tab}a-secret{Enter}");

  await expect.element(screen.getByText("keeper")).toBeVisible();
  await expect.element(screen.getByText("مسجّل النقاط")).toBeVisible();
  await expect.element(username).not.toBeInTheDocument();
});

test("signIn_badCredentials_saysSoAndKeepsTheUsername", async ({ network }) => {
  network.use(me);
  const { screen, username, password, signInAs } = await openControlWindow();

  await signInAs("keeper", "wrong");

  await expect
    .element(screen.getByRole("alert"))
    .toHaveTextContent(
      "اسم المستخدم أو كلمة المرور غير صحيحة. يلزم التحقق منهما ثم المحاولة مرة أخرى.",
    );
  await expect.element(username).toHaveValue("keeper");
  await expect.element(password).toHaveFocus();
});

test("signIn_afterARefusal_typingReplacesThePassword", async ({ network }) => {
  network.use(me);
  const { screen, signInAs } = await openControlWindow();
  await signInAs("keeper", "wrong");
  await expect.element(screen.getByRole("alert")).toBeVisible();

  await userEvent.keyboard("a-secret{Enter}");

  await expect.element(screen.getByText("keeper")).toBeVisible();
});

test.for([
  ["serverError", () => new HttpResponse(null, { status: 500 })],
  ["noAnswer", () => HttpResponse.error()],
] as const)(
  "signIn_%s_saysTheSystemDidNotAnswerAndKeepsBothFields",
  async ([, answer], { network }) => {
    network.use(http.get("/api/v1/me", answer));
    const { screen, username, password, signInAs } = await openControlWindow();

    await signInAs("keeper");

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent(
        "تعذّر الوصول إلى النظام. يلزم التأكد من أنه يعمل ثم المحاولة مرة أخرى.",
      );
    await expect.element(username).toHaveValue("keeper");
    await expect.element(password).toHaveValue("a-secret");
  },
);

test("signIn_emptyFields_namesEachAndSendsNothing", async ({ network }) => {
  const sent: string[] = [];
  network.use(
    http.get("/api/v1/me", ({ request }) => {
      sent.push(request.url);
      return new HttpResponse(null, { status: 401 });
    }),
  );
  const { username, password, submit } = await openControlWindow();

  await userEvent.click(submit);

  await expect
    .element(username)
    .toHaveAccessibleDescription("يلزم إدخال اسم المستخدم.");
  await expect.element(username).toBeInvalid();
  await expect.element(username).toHaveFocus();
  await expect
    .element(password)
    .toHaveAccessibleDescription("يلزم إدخال كلمة المرور.");
  expect(sent).toEqual([]);
});

test("signIn_whilePending_isNotSentAgain", async ({ network }) => {
  const sent: string[] = [];
  network.use(
    http.get("/api/v1/me", async ({ request }) => {
      sent.push(request.url);
      await delay(300);
      return HttpResponse.json(accounts[0]);
    }),
  );
  const { screen, signInAs } = await openControlWindow();

  await signInAs("keeper");
  await expect
    .element(screen.getByRole("button", { name: "جارٍ تسجيل الدخول…" }))
    .toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Enter}");

  await expect.element(screen.getByText("keeper")).toBeVisible();
  // A second attempt would be queued behind the first.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(sent).toHaveLength(1);
});

test("signIn_noAnswerToTheButton_enterTriesAgain", async ({ network }) => {
  network.use(http.get("/api/v1/me", () => HttpResponse.error()));
  const { screen, signInAs } = await openControlWindow();
  await signInAs("keeper");
  await expect.element(screen.getByRole("alert")).toBeVisible();

  network.use(me);
  await userEvent.keyboard("{Enter}");

  await expect.element(screen.getByText("keeper")).toBeVisible();
});

test("session_401MidSession_returnsToSignInAndSaysWhy", async ({ network }) => {
  network.use(me);
  const { screen, controlSession, username, signInAs } =
    await openControlWindow();
  await signInAs("admin");
  await expect.element(screen.getByText("admin")).toBeVisible();

  network.use(refuseAll);
  await controlSession.client.GET("/api/v1/me");

  await expect.element(username).toBeVisible();
  await expect
    .element(screen.getByRole("alert"))
    .toHaveTextContent(
      "لم تعد بيانات الدخول مقبولة. يلزم تسجيل الدخول مرة أخرى للمتابعة.",
    );
});

test("session_signedIn_everyRequestCarriesTheCredentials", async ({
  network,
}) => {
  network.use(me);
  const { screen, controlSession, signInAs } = await openControlWindow();
  await signInAs("admin");
  await expect.element(screen.getByText("admin")).toBeVisible();

  const { data } = await controlSession.client.GET("/api/v1/me");

  expect(data).toEqual({ username: "admin", role: "ADMIN" });
});

test("signOut_always_returnsToAnEmptySignInAndSendsNoCredentials", async ({
  network,
}) => {
  network.use(me);
  const { screen, controlSession, username, password, signInAs } =
    await openControlWindow();
  await signInAs("keeper");

  await userEvent.click(screen.getByRole("button", { name: "تسجيل الخروج" }));

  await expect.element(username).toHaveValue("");
  await expect.element(password).toHaveValue("");
  await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
  const { response } = await controlSession.client.GET("/api/v1/me");
  expect(response.status).toBe(401);
});

test("views_scorekeeper_seesNoAdminView", async ({ network }) => {
  network.use(me);
  const { screen, signInAs } = await openControlWindow();

  await signInAs("keeper");

  await expect
    .element(screen.getByRole("button", { name: "المباراة" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(screen.getByRole("button", { name: "الإعداد" }))
    .not.toBeInTheDocument();
});

test("views_admin_opensTheAdminView", async ({ network }) => {
  network.use(me);
  const { screen, signInAs } = await openControlWindow();
  await signInAs("admin");

  const admin = screen.getByRole("button", { name: "الإعداد" });
  await userEvent.click(admin);

  await expect.element(admin).toHaveAttribute("aria-current", "page");
  await expect
    .element(screen.getByRole("heading", { level: 1 }))
    .toHaveTextContent("الإعداد");
});

test("controls_everyOne_isAtLeastTheSmallestTarget", async ({ network }) => {
  network.use(me);
  const { screen, username, signInAs } = await openControlWindow();
  await expect.element(username).toBeVisible();
  const heights = () =>
    [...document.querySelectorAll("button, input")]
      .filter((control) => control.checkVisibility())
      .map((control) => control.getBoundingClientRect().height);
  const signedOut = heights();

  await signInAs("admin");
  await expect.element(screen.getByText("admin")).toBeVisible();

  const all = [...signedOut, ...heights()];
  expect(all).toHaveLength(8);
  expect(all.filter((height) => height < 44)).toEqual([]);
});

test("signIn_beforeSigningIn_theLanguageCanBeSwitched", async () => {
  const { screen, username } = await openControlWindow();
  await userEvent.fill(username, "keeper");

  await userEvent.click(screen.getByRole("button", { name: "English" }));

  await expect.element(screen.getByLabelText("Username")).toHaveValue("keeper");
  expect(document.documentElement).toHaveAttribute("dir", "ltr");
  await userEvent.click(screen.getByRole("button", { name: "العربية" }));
  await expect.element(username).toBeVisible();
  expect(document.documentElement).toHaveAttribute("dir", "rtl");
});

test("signIn_languageSwitchedByKeyboard_keepsTheFocusOnTheSwitch", async () => {
  const { screen } = await openControlWindow();
  const toEnglish = screen.getByRole("button", { name: "English" });
  toEnglish.element().focus();

  await userEvent.keyboard("{Enter}");

  await expect
    .element(screen.getByRole("button", { name: "العربية" }))
    .toHaveFocus();
});
