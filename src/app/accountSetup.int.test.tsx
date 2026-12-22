import { http, HttpResponse } from "msw/http";
import { expect } from "vitest";
import { userEvent } from "vitest/browser";
import { aChampionship } from "./testing/championshipFixture.ts";
import { test } from "./testing/network.ts";
import { openControlWindow } from "./testing/openControlWindow.tsx";

// The accounts of the setup view: made and removed by username, never listed.

async function openAccounts(...args: Parameters<typeof openControlWindow>) {
  const opened = await openControlWindow(...args);
  await opened.openSection("الحسابات");
  const usernames = opened.screen.getByRole("textbox", {
    name: "اسم المستخدم",
  });
  return {
    ...opened,
    newUsername: usernames.first(),
    oldUsername: usernames.last(),
    password: opened.screen.getByLabelText("كلمة المرور"),
  };
}

test("account_created_sendsItAndEmptiesThePassword", async ({ network }) => {
  const championship = aChampionship();
  const opened = await openAccounts(network, championship);

  await userEvent.click(opened.newUsername);
  await userEvent.keyboard("table-1{Tab}a-secret{Enter}");

  await expect
    .element(opened.screen.getByText("أُضيف الحساب: table-1"))
    .toBeVisible();
  expect(championship.writes).toEqual([
    {
      method: "POST",
      path: "/api/v1/accounts",
      body: { username: "table-1", password: "a-secret", role: "SCOREKEEPER" },
    },
  ]);
  await expect.element(opened.password).toHaveValue("");
  await expect.element(opened.newUsername).toHaveFocus();
});

test("account_wrongUsernameAndNoPassword_namesEachAndSendsNothing", async ({
  network,
}) => {
  const championship = aChampionship();
  const opened = await openAccounts(network, championship);

  await userEvent.fill(opened.newUsername, "مسجل");
  await userEvent.keyboard("{Enter}");

  await expect
    .element(opened.newUsername)
    .toHaveAccessibleDescription(/من 1 إلى 64 من الأحرف اللاتينية/);
  await expect
    .element(opened.password)
    .toHaveAccessibleDescription("يلزم إدخال كلمة المرور.");
  expect(championship.writes).toEqual([]);
});

test("account_usernameTaken_saysSo", async ({ network }) => {
  const opened = await openAccounts(network, aChampionship());

  await userEvent.click(opened.newUsername);
  await userEvent.keyboard("keeper{Tab}a-secret{Enter}");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/مستخدم من قبل/);
});

test("account_notAnswered_saysItMayBeDone", async ({ network }) => {
  const opened = await openAccounts(network, aChampionship());
  network.use(http.post("/api/v1/accounts", () => HttpResponse.error()));

  await userEvent.click(opened.newUsername);
  await userEvent.keyboard("table-1{Tab}a-secret{Enter}");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/قد يكون التغيير قد تم/);
});

test.for([
  ["keeper", "status", "حُذف الحساب: keeper"],
  ["nobody", "alert", "لا يوجد حساب بهذا الاسم. يلزم التحقق من كتابته."],
  ["admin", "alert", "هذا آخر حساب مشرف، لذلك لا يمكن حذفه."],
] as const)(
  "account_delete_%s_answers",
  async ([username, role, answer], { network }) => {
    const opened = await openAccounts(network, aChampionship());

    await userEvent.fill(opened.oldUsername, username);
    await opened.press("حذف الحساب");

    await expect
      .element(opened.screen.getByRole(role).filter({ hasText: answer }))
      .toBeVisible();
  },
);

test("account_deleteTheOneSignedIn_warnsWhileTyping", async ({ network }) => {
  const opened = await openAccounts(network, aChampionship());

  await userEvent.fill(opened.oldUsername, "admin");

  await expect
    .element(opened.oldUsername)
    .toHaveAccessibleDescription(
      "هذا هو الحساب المستخدم الآن. حذفه ينهي الجلسة.",
    );
});
