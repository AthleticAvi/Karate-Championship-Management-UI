import { expect, test } from "./fixtures.ts";

test("setup_athletesToABout_isReadyToScore", async ({
  page,
  adminCredentials,
}) => {
  await page.goto("/control");
  await page.getByLabel("اسم المستخدم").fill(adminCredentials.username);
  await page.getByLabel("كلمة المرور").fill(adminCredentials.password);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "الإعداد" }).click();

  // Typed without waiting for each to be saved.
  const name = page.getByRole("textbox", { name: "الاسم", exact: true });
  await name.click();
  await page.keyboard.type("عبد الرحمن الهاشمي");
  await page.keyboard.press("Tab");
  await page.keyboard.type("٤٢٫٥");
  await page.keyboard.press("Enter");
  await page.keyboard.type("أحمد سالم");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Omar");
  await page.keyboard.press("Enter");
  // Other tests of the run register athletes too.
  await expect(
    page
      .getByRole("rowheader")
      .filter({ hasText: /^(أحمد سالم|عبد الرحمن الهاشمي|Omar)$/ }),
  ).toHaveText(["أحمد سالم", "عبد الرحمن الهاشمي", "Omar"]);
  await expect(page.getByText("42.5 كغ")).toBeVisible();

  await page.getByRole("button", { name: "الحكام" }).click();
  await name.fill("ماجد");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("rowheader")).toHaveText(["ماجد"]);

  await page.getByRole("button", { name: "المباريات" }).click();
  await page.getByRole("combobox", { name: "إضافة حكم" }).fill("ماجد");
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: "AKA" }).fill("عبدالرحمن");
  await page.keyboard.press("Tab");
  await page.getByRole("combobox", { name: "AO" }).fill("Omar");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByText("أُضيفت المباراة")).toBeVisible();

  // The wrong athlete, put right before the start.
  await page.getByRole("button", { name: /^تعديل عبد الرحمن/ }).click();
  await expect(
    page.getByRole("heading", { name: "تعديل المباراة" }),
  ).toBeVisible();
  await page.getByRole("combobox", { name: "AO" }).fill("احمد");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("حُفظت المباراة")).toBeVisible();

  // One in a bout stays: the backend refuses, and the page says why.
  await page.getByRole("button", { name: "اللاعبون" }).click();
  await page.getByRole("button", { name: "حذف أحمد سالم" }).click();
  await expect(page.getByRole("alert")).toContainText("مسجّل في مباراة");

  await page.getByRole("button", { name: "المباراة", exact: true }).click();
  await page.getByRole("button", { name: /أحمد سالم.*عبد الرحمن/ }).click();
  await expect(page.getByRole("button", { name: "مباراة أخرى" })).toBeVisible();
});

test("setup_newScorekeeper_signsInWithoutTheSetupView", async ({
  page,
  adminCredentials,
}) => {
  await page.goto("/control");
  await page.getByLabel("اسم المستخدم").fill(adminCredentials.username);
  await page.getByLabel("كلمة المرور").fill(adminCredentials.password);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "الإعداد" }).click();
  await page.getByRole("button", { name: "الحسابات" }).click();
  await page.getByLabel("اسم المستخدم").first().fill("table-1");
  await page.getByLabel("كلمة المرور").fill("made-for-this-run");
  await page.keyboard.press("Enter");
  await expect(page.getByText("أُضيف الحساب: table-1")).toBeVisible();

  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await page.getByLabel("اسم المستخدم").fill("table-1");
  await page.getByLabel("كلمة المرور").fill("made-for-this-run");
  await page.keyboard.press("Enter");

  await expect(page.getByText("مسجّل النقاط")).toBeVisible();
  await expect(page.getByRole("button", { name: "الإعداد" })).toHaveCount(0);
});
