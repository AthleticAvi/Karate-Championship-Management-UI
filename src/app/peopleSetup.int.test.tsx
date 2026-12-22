import { http, HttpResponse } from "msw/http";
import { expect } from "vitest";
import { userEvent } from "vitest/browser";
import {
  aChampionship,
  anAthlete,
  type Championship,
} from "./testing/championshipFixture.ts";
import { test } from "./testing/network.ts";
import { openControlWindow } from "./testing/openControlWindow.tsx";

// The athletes and referees of the setup view, from the form to the request and back on the list.

const names = ["أحمد علي", "بدر سالم", "فاطمة حسن"] as const;

function someAthletes(): Championship {
  return aChampionship({
    athletes: [
      anAthlete("1", names[0], 42.5),
      anAthlete("2", names[1]),
      anAthlete("3", names[2]),
    ],
  });
}

type Opened = Awaited<ReturnType<typeof openControlWindow>>;

function nameField({ screen }: Opened) {
  return screen.getByRole("textbox", { name: "الاسم", exact: true });
}

function rows({ screen }: Opened) {
  return screen.getByRole("rowheader");
}

test("athletes_typedOneAfterAnotherByKeyboard_areAllAdded", async ({
  network,
}) => {
  const championship = aChampionship();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");
  await expect
    .element(opened.screen.getByText(/لا يوجد لاعبون بعد/).first())
    .toBeVisible();

  await userEvent.click(nameField(opened));
  // No wait between them: the form is ready for the next before the last is saved.
  await userEvent.keyboard("Omar{Tab}٤٥٫٥{Enter}Sami{Enter}Nour{Enter}");

  await expect.element(rows(opened)).toHaveLength(3);
  expect(
    championship.athletes.map(({ name, weightKg }) => [name, weightKg]),
  ).toEqual([
    ["Omar", 45.5],
    ["Sami", null],
    ["Nour", null],
  ]);
  await expect.element(nameField(opened)).toHaveValue("");
  await expect.element(nameField(opened)).toHaveFocus();
});

test("athletes_nameMissingOrWeightWrong_saysSoAndSendsNothing", async ({
  network,
}) => {
  const championship = aChampionship();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");

  await opened.press("إضافة");
  await expect
    .element(nameField(opened))
    .toHaveAccessibleDescription("يلزم إدخال الاسم.");
  await userEvent.keyboard("Omar{Tab}300{Enter}");

  const weight = opened.screen.getByRole("textbox", { name: /الوزن/ });
  await expect
    .element(weight)
    .toHaveAccessibleDescription("يلزم إدخال وزن أكبر من 0 ولا يزيد على 250.");
  await expect.element(weight).toHaveFocus();
  expect(championship.writes).toEqual([]);
});

test("athletes_nameAlreadyThere_isPointedOutButNotRefused", async ({
  network,
}) => {
  const championship = someAthletes();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");
  await expect.element(rows(opened)).toHaveLength(3);

  await userEvent.fill(nameField(opened), "احمد على");

  await expect
    .element(nameField(opened))
    .toHaveAccessibleDescription("يوجد بهذا الاسم من قبل: أحمد علي");
  await userEvent.keyboard("{Enter}");
  await expect.element(rows(opened)).toHaveLength(4);
});

test("athletes_searchTypedAnotherWay_findsTheName", async ({ network }) => {
  const opened = await openControlWindow(network, someAthletes());
  await opened.openSection("اللاعبون");
  const search = opened.screen.getByRole("searchbox");

  await userEvent.fill(search, "فاطمه");
  await expect.element(rows(opened)).toHaveTextContent("فاطمة حسن");
  await expect.element(opened.screen.getByText("لاعب واحد")).toBeVisible();

  await userEvent.fill(search, "زيد");
  await expect
    .element(opened.screen.getByText("لا توجد نتائج لهذا الاسم."))
    .toBeVisible();
});

test("athletes_edited_showsTheNewDetails", async ({ network }) => {
  const championship = someAthletes();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");

  await opened.press("تعديل أحمد علي");
  await expect.element(nameField(opened)).toHaveValue("أحمد علي");
  await expect.element(nameField(opened)).toHaveFocus();
  await userEvent.fill(nameField(opened), "أحمد عمر");
  await userEvent.keyboard("{Enter}");

  await expect
    .element(opened.screen.getByRole("rowheader", { name: "أحمد عمر" }))
    .toBeVisible();
  expect(championship.writes).toEqual([
    {
      method: "PUT",
      path: "/api/v1/athletes/1",
      body: { name: "أحمد عمر", weightKg: 42.5 },
    },
  ]);
  await expect
    .element(opened.screen.getByRole("heading", { name: "إضافة لاعب" }))
    .toBeVisible();
});

test("athletes_editNotSaved_keepsWhatWasTyped", async ({ network }) => {
  const opened = await openControlWindow(network, someAthletes());
  await opened.openSection("اللاعبون");
  await opened.press("تعديل أحمد علي");
  network.use(http.put("/api/v1/athletes/1", () => HttpResponse.error()));

  await userEvent.fill(nameField(opened), "أحمد عمر");
  await userEvent.keyboard("{Enter}");

  await expect.element(opened.screen.getByRole("alert")).toBeVisible();
  await expect.element(nameField(opened)).toHaveValue("أحمد عمر");
});

test("athletes_deleted_canBeUndone", async ({ network }) => {
  const championship = someAthletes();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");

  await opened.press("حذف أحمد علي");
  await expect.element(rows(opened)).toHaveLength(2);
  await opened.press("تراجع");

  await expect.element(rows(opened)).toHaveLength(3);
  expect(championship.athletes.at(-1)).toMatchObject({
    name: "أحمد علي",
    weightKg: 42.5,
  });
});

test("athletes_deletedByKeyboard_undoIsTheNextStop", async ({ network }) => {
  const opened = await openControlWindow(network, someAthletes());
  await opened.openSection("اللاعبون");

  await opened.press("حذف أحمد علي");
  await expect.element(rows(opened)).toHaveLength(2);
  await userEvent.keyboard("{Tab}");

  await expect
    .element(opened.screen.getByRole("button", { name: "تراجع" }))
    .toHaveFocus();
});

test("athletes_deleteOneInABout_saysWhyAndKeepsThem", async ({ network }) => {
  const opened = await openControlWindow(
    network,
    aChampionship({
      athletes: [anAthlete("1", names[0]), anAthlete("2", names[1])],
      games: [{ id: "g", status: "NOT_STARTED", aka: "1", ao: "2", panel: [] }],
    }),
  );
  await opened.openSection("اللاعبون");

  await opened.press("حذف أحمد علي");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toHaveTextContent("أحمد علي مسجّل في مباراة، لذلك لا يمكن حذفه.");
  await expect.element(rows(opened)).toHaveLength(2);
});

test("athletes_addNotAnswered_isKeptToTryAgain", async ({ network }) => {
  const championship = aChampionship();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");
  network.use(
    http.post("/api/v1/athletes", () => HttpResponse.error(), { once: true }),
  );

  await userEvent.click(nameField(opened));
  await userEvent.keyboard("Omar{Enter}Sami{Enter}");
  await expect.element(rows(opened)).toHaveTextContent("Sami");
  await expect
    .element(opened.screen.getByRole("alert"))
    .toHaveTextContent(
      "لم تكتمل إضافة Omar. لم يصل رد من النظام. يلزم التحقق من القائمة قبل المحاولة مرة أخرى.",
    );
  await opened.press("إعادة المحاولة");

  await expect.element(rows(opened)).toHaveLength(2);
  await expect
    .element(opened.screen.getByRole("alert"))
    .not.toBeInTheDocument();
});

test("athletes_listNotLoaded_offersAnotherTry", async ({ network }) => {
  const championship = someAthletes();
  const opened = await openControlWindow(network, championship);
  network.use(
    http.get("/api/v1/athletes", () => HttpResponse.error(), { once: true }),
  );
  await opened.openSection("اللاعبون");
  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/تعذّر تحميل القائمة/);

  await opened.press("إعادة المحاولة");

  await expect.element(rows(opened)).toHaveLength(3);
});

test("referees_added_haveNoWeight", async ({ network }) => {
  const championship = aChampionship();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("الحكام");
  await expect
    .element(opened.screen.getByRole("textbox", { name: /الوزن/ }))
    .not.toBeInTheDocument();

  await userEvent.click(nameField(opened));
  await userEvent.keyboard("Majed{Enter}");

  await expect.element(rows(opened)).toHaveTextContent("Majed");
  expect(championship.writes).toEqual([
    { method: "POST", path: "/api/v1/referees", body: { name: "Majed" } },
  ]);
});

test("sections_halfTypedName_isThereAfterLookingElsewhere", async ({
  network,
}) => {
  const opened = await openControlWindow(network, aChampionship());
  await opened.openSection("اللاعبون");
  await userEvent.fill(nameField(opened), "أحمد");

  await opened.press("الحكام");
  await opened.press("المباراة");
  await opened.openSection("اللاعبون");

  await expect.element(nameField(opened)).toHaveValue("أحمد");
});

test("athletes_whileAnEditIsSaved_noOtherStarts", async ({ network }) => {
  const opened = await openControlWindow(network, someAthletes());
  await opened.openSection("اللاعبون");
  let answer: (() => void) | undefined;
  network.use(
    http.put("/api/v1/athletes/1", async () => {
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return HttpResponse.json({});
    }),
  );
  await opened.press("تعديل أحمد علي");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(opened.screen.getByRole("button", { name: "جارٍ الحفظ…" }))
    .toBeVisible();

  // Off, but still in the tab order: the press is the page's to ignore.
  await userEvent.click(
    opened.screen.getByRole("button", { name: "تعديل بدر سالم" }),
    { force: true },
  );
  await expect.element(nameField(opened)).toHaveValue("أحمد علي");
  // The request may still be on its way: there is nothing to answer until the mock has it.
  await expect.poll(() => answer).toBeDefined();
  answer?.();

  await expect.element(opened.screen.getByText("حُفظ: أحمد علي")).toBeVisible();
});
