import { expect, test } from "./fixtures.ts";

test("signIn_suiteAdmin_opensTheAdminView", async ({
  page,
  adminCredentials,
}) => {
  await page.goto("/control");
  await page.getByLabel("اسم المستخدم").fill(adminCredentials.username);
  await page.getByLabel("كلمة المرور").fill(adminCredentials.password);
  await page.keyboard.press("Enter");

  await expect(page.getByText(adminCredentials.username)).toBeVisible();
  await page.getByRole("button", { name: "الإعداد" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("الإعداد");
});

// A browser login prompt would hold the answer back, and the page would never say this.
test("signIn_wrongPassword_isRefusedInThePage", async ({
  page,
  adminCredentials,
}) => {
  await page.goto("/control");
  await page.getByLabel("اسم المستخدم").fill(adminCredentials.username);
  await page.getByLabel("كلمة المرور").fill("not-the-password");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("alert")).toContainText(
    "اسم المستخدم أو كلمة المرور غير صحيحة",
  );
});
