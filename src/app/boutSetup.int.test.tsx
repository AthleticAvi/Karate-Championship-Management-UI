import { http, HttpResponse } from "msw/http";
import { expect } from "vitest";
import { userEvent } from "vitest/browser";
import {
  aChampionship,
  anAthlete,
  type Championship,
  type Game,
} from "./testing/championshipFixture.ts";
import { test } from "./testing/network.ts";
import { openControlWindow } from "./testing/openControlWindow.tsx";

// Bouts: set up by an admin, locked while one is in progress, and picked to score by either role.

function aGame(fields: Partial<Game> = {}): Game {
  return {
    id: "g1",
    status: "NOT_STARTED",
    aka: "1",
    ao: "2",
    panel: [],
    ...fields,
  };
}

function withGames(...games: readonly Game[]): Championship {
  return aChampionship({
    athletes: [
      anAthlete("1", "أحمد علي", 40),
      anAthlete("2", "بدر سالم"),
      anAthlete("3", "عبد الرحمن"),
    ],
    referees: [
      anAthlete("r1", "ماجد"),
      anAthlete("r2", "نواف"),
      anAthlete("r3", "هاني"),
    ],
    games,
  });
}

type Opened = Awaited<ReturnType<typeof openControlWindow>>;

function picker({ screen }: Opened, name: string) {
  return screen.getByRole("combobox", { name, exact: true });
}

const addReferee = "إضافة حكم إلى الهيئة";

/**
 * Opens the bout of أحمد and بدر to edit it, and waits for its form: until the bout is read, the
 * form for a new one is still there, and would take what is typed.
 */
async function editFirstBout(opened: Opened) {
  await opened.press("تعديل أحمد علي ضد بدر سالم");
  await expect.element(picker(opened, "AO")).toHaveValue("بدر سالم");
}

test("bout_enteredByKeyboard_isCreatedAndTheNextKeepsThePanel", async ({
  network,
}) => {
  const championship = withGames();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await userEvent.fill(picker(opened, addReferee), "ماجد");
  await userEvent.keyboard("{Enter}");
  await userEvent.fill(picker(opened, addReferee), "نواف");
  await userEvent.keyboard("{Enter}");

  // Without the hamza and the space: Tab takes the first match, Enter then sends the form.
  await userEvent.fill(picker(opened, "AKA"), "احمد");
  await userEvent.keyboard("{Tab}");
  await userEvent.fill(picker(opened, "AO"), "عبدالرحمن");
  await userEvent.keyboard("{Enter}{Enter}");

  await expect
    .element(opened.screen.getByText(/أُضيفت المباراة/))
    .toHaveTextContent("أُضيفت المباراة: أحمد علي ضد عبد الرحمن");
  expect(championship.writes).toEqual([
    {
      method: "POST",
      path: "/api/v1/kumite-games",
      body: {
        format: "ELIMINATION",
        medalGame: false,
        extraGame: false,
        akaAthleteId: "1",
        aoAthleteId: "3",
        panel: [
          { refereeId: "r1", role: "REFEREE" },
          { refereeId: "r2", role: "JUDGE" },
        ],
      },
    },
  ]);
  await expect.element(picker(opened, "AKA")).toHaveValue("");
  await expect.element(picker(opened, "AKA")).toHaveFocus();
  await expect
    .element(
      opened.screen.getByRole("button", { name: "إزالة ماجد من الهيئة" }),
    )
    .toBeVisible();
});

test("bout_arrowsAndEscape_moveThroughAndLeaveTheMatches", async ({
  network,
}) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");
  const aka = picker(opened, "AKA");
  await userEvent.click(aka);

  await userEvent.keyboard(
    "{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}{Enter}",
  );
  // Down past the last comes round to the first, up from there to the last.
  await expect.element(aka).toHaveValue("عبد الرحمن");
  await userEvent.keyboard("زيد{Escape}");

  await expect.element(aka).toHaveValue("عبد الرحمن");
  await expect.element(aka).toHaveAttribute("aria-expanded", "false");
});

test("bout_enterInAFieldOnlyClicked_keepsWhoWasPicked", async ({ network }) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");
  const aka = picker(opened, "AKA");
  await userEvent.fill(aka, "عبد");
  await userEvent.keyboard("{Enter}");

  await userEvent.click(aka);
  await userEvent.keyboard("{Enter}");

  // The form was sent: it asks for the other side.
  await expect.element(picker(opened, "AO")).toHaveFocus();
  await expect.element(aka).toHaveValue("عبد الرحمن");
});

test("bout_oneAthlete_isNotOfferedForBothSides", async ({ network }) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");
  await userEvent.fill(picker(opened, "AKA"), "أحمد");
  await userEvent.keyboard("{Enter}");

  await userEvent.click(picker(opened, "AO"));

  const offered = opened.screen.getByRole("listbox").getByRole("option");
  await expect.element(offered).toHaveLength(2);
  await expect.element(offered.first()).not.toMatchTextContent(/أحمد/);
  await expect.element(offered.last()).not.toMatchTextContent(/أحمد/);
});

test("bout_withoutAnAthlete_saysSoAndSendsNothing", async ({ network }) => {
  const championship = withGames();
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await userEvent.fill(picker(opened, "AKA"), "أحمد");
  await userEvent.keyboard("{Enter}{Enter}");

  await expect
    .element(picker(opened, "AO"))
    .toHaveAccessibleDescription("يلزم اختيار لاعب من القائمة.");
  await expect.element(picker(opened, "AO")).toHaveFocus();
  expect(championship.writes).toEqual([]);
});

test("bout_edited_recordsOnlyWhatChanged", async ({ network }) => {
  const championship = withGames(
    aGame({ panel: [{ refereeId: "r1", role: "REFEREE" }] }),
  );
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);

  await userEvent.fill(picker(opened, "AO"), "عبد");
  await userEvent.keyboard("{Enter}");
  await userEvent.fill(picker(opened, addReferee), "هاني");
  await userEvent.keyboard("{Enter}");
  await opened.press("حفظ");

  await expect.element(opened.screen.getByText(/حُفظت المباراة/)).toBeVisible();
  expect(championship.games).toEqual([
    aGame({
      ao: "3",
      panel: [
        { refereeId: "r1", role: "REFEREE" },
        { refereeId: "r3", role: "JUDGE" },
      ],
    }),
  ]);
  expect(championship.writes).toHaveLength(2);
});

test("bout_sidesTraded_isExplainedAndNotSent", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);
  // Each is offered once the other side no longer holds them.
  await userEvent.fill(picker(opened, "AKA"), "");
  await userEvent.fill(picker(opened, "AO"), "أحمد");
  await userEvent.keyboard("{Enter}");
  await userEvent.fill(picker(opened, "AKA"), "بدر");
  await userEvent.keyboard("{Enter}");

  await opened.press("حفظ");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/لا يمكن تبديل جهتي اللاعبين/);
  expect(championship.writes).toEqual([]);
});

test("bout_notCreated_keepsTheForm", async ({ network }) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");
  network.use(
    http.post(
      "/api/v1/kumite-games",
      () => new HttpResponse(null, { status: 400 }),
    ),
  );
  await userEvent.fill(picker(opened, "AKA"), "أحمد");
  await userEvent.keyboard("{Tab}");
  await userEvent.fill(picker(opened, "AO"), "بدر");
  await userEvent.keyboard("{Enter}{Enter}");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/لم يقبل النظام المباراة/);
  await expect.element(picker(opened, "AKA")).toHaveValue("أحمد علي");
});

test.for(["FIGHTING", "TIME_UP", "DECIDED"] as const)(
  "setup_aBout%s_isLockedAndLeadsToIt",
  async (status, { network }) => {
    const championship = withGames(aGame({ status }));
    const opened = await openControlWindow(network, championship);

    await opened.press("الإعداد");

    await expect.element(opened.screen.getByText(/الإعداد مقفل/)).toBeVisible();
    await expect
      .element(opened.screen.getByRole("button", { name: "اللاعبون" }))
      .not.toBeInTheDocument();
    await expect
      .element(opened.screen.getByRole("textbox"))
      .not.toBeInTheDocument();
    await opened.press("الانتقال إلى المباراة");
    await expect
      .element(opened.screen.getByRole("button", { name: "مباراة أخرى" }))
      .toBeVisible();
  },
);

test("setup_boutEndsMeanwhile_opensOnCheckingAgain", async ({ network }) => {
  const championship = withGames(aGame({ status: "FIGHTING" }));
  const opened = await openControlWindow(network, championship);
  await opened.press("الإعداد");
  await opened.gamesListed();

  championship.games = [aGame({ status: "APPROVED" })];
  await opened.press("التحقق مجددًا");

  await expect
    .element(opened.screen.getByRole("button", { name: "اللاعبون" }))
    .toBeVisible();
});

test("setup_boutStartsMeanwhile_locksOnTheNextSection", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("اللاعبون");
  await opened.gamesListed();

  championship.games = [aGame({ status: "FIGHTING" })];
  await opened.press("الحكام");

  await expect.element(opened.screen.getByText(/الإعداد مقفل/)).toBeVisible();
});

test("scoring_scorekeeper_picksABoutThatSurvivesA401", async ({ network }) => {
  const championship = withGames(
    aGame({ id: "g2", aka: "3", ao: "1" }),
    aGame(),
  );
  const opened = await openControlWindow(network, championship, "keeper");
  const { screen, controlSession } = opened;
  // The first one created is fought first.
  await expect.element(screen.getByRole("listitem")).toHaveLength(2);
  await expect
    .element(screen.getByRole("listitem").first())
    .toMatchTextContent(/بدر سالم.*أحمد علي/);
  await userEvent.click(screen.getByRole("button", { name: /عبد الرحمن/ }));
  await expect.element(screen.getByText("عبد الرحمن").first()).toBeVisible();

  championship.accounts = [];
  await controlSession.client.GET("/api/v1/me");
  await expect.element(screen.getByRole("alert")).toBeVisible();
  championship.accounts = [{ username: "keeper", role: "SCOREKEEPER" }];
  await opened.signIn();

  await expect.element(screen.getByText("عبد الرحمن").first()).toBeVisible();
  await opened.press("مباراة أخرى");
  await expect.element(screen.getByRole("listitem")).toHaveLength(2);
});

test("scoring_searchByEitherAthlete_findsAFinishedBoutToo", async ({
  network,
}) => {
  const opened = await openControlWindow(
    network,
    withGames(aGame(), aGame({ id: "g0", ao: "3", status: "APPROVED" })),
    "keeper",
  );

  await userEvent.fill(opened.screen.getByRole("searchbox"), "عبدالرحمن");

  await expect
    .element(opened.screen.getByRole("listitem"))
    .toMatchTextContent(/عبد الرحمن.*أحمد علي.*معتمدة/);
});

test("scoring_finishedBouts_sayHowEachEnded", async ({ network }) => {
  const result = {
    outcome: "WIN",
    winner: "AO",
    reason: "POINTS",
    bothDisqualified: false,
  } as const;
  const opened = await openControlWindow(
    network,
    withGames(
      aGame({ id: "won", status: "APPROVED", result }),
      aGame({
        id: "draw",
        status: "APPROVED",
        result: {
          ...result,
          outcome: "DRAW",
          winner: null,
          reason: "HIKIWAKE",
        },
      }),
      aGame({
        id: "both",
        status: "APPROVED",
        result: {
          outcome: "NO_RESULT",
          winner: null,
          reason: "DOUBLE_DISQUALIFICATION",
          bothDisqualified: true,
        },
      }),
      aGame({ id: "voided", status: "VOIDED", result }),
    ),
    "keeper",
  );
  await userEvent.click(opened.screen.getByText(/^المنتهية/));
  const rows = opened.screen.getByRole("listitem");

  await expect.element(rows).toHaveLength(4);
  // Blue is on the left, so the tag stands between the two names.
  await expect
    .element(rows.nth(0))
    .toMatchTextContent(/^AO.*الفائز.*AKA.*معتمدة$/);
  await expect.element(rows.nth(1)).toMatchTextContent(/تعادل$/);
  await expect.element(rows.nth(2)).toMatchTextContent(/استبعاد الطرفين$/);
  await expect.element(rows.nth(3)).toMatchTextContent(/ملغاة$/);
  await expect.element(opened.screen.getByText("الفائز")).toHaveLength(1);
});

test("scoring_noBouts_saysWhereTheyComeFrom", async ({ network }) => {
  const opened = await openControlWindow(network, aChampionship(), "keeper");

  await expect
    .element(opened.screen.getByText(/لا توجد مباريات بعد/))
    .toBeVisible();
});

test("scoring_renamedAthlete_showsTheNewNameOnReturn", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await userEvent.click(
    opened.screen.getByRole("button", { name: /أحمد علي/ }),
  );
  await opened.openSection("اللاعبون");
  await opened.press("تعديل أحمد علي");
  await userEvent.fill(
    opened.screen.getByRole("textbox", { name: "الاسم", exact: true }),
    "Omar",
  );
  await userEvent.keyboard("{Enter}");
  await expect.element(opened.screen.getByText("حُفظ: Omar")).toBeVisible();

  await opened.press("المباراة");

  await expect
    .element(opened.screen.getByText("Omar", { exact: true }).first())
    .toBeVisible();
});

test.for(["ar", "en"])(
  "scoring_in%s_akaIsOnTheRight",
  async (language, { network }) => {
    const opened = await openControlWindow(
      network,
      withGames(aGame()),
      "keeper",
    );
    await opened.translations.changeLanguage(language);

    const left = (text: string) =>
      opened.screen
        .getByText(text, { exact: true })
        .element()
        .getBoundingClientRect().left;
    await expect.element(opened.screen.getByText("AKA")).toBeVisible();
    expect(left("AKA")).toBeGreaterThan(left("AO"));
  },
);

test("bout_startedWhileEdited_isNotChanged", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);
  await userEvent.fill(picker(opened, "AO"), "عبد");
  await userEvent.keyboard("{Enter}");
  await opened.gamesListed();

  championship.games = [aGame({ status: "FIGHTING" })];
  await opened.press("حفظ");

  await expect.element(opened.screen.getByText(/الإعداد مقفل/)).toBeVisible();
  expect(championship.writes).toEqual([]);
});

test("bout_typedOverButNotTaken_isNobody", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);

  await userEvent.fill(picker(opened, "AO"), "عبد");
  await opened.press("حفظ");

  await expect
    .element(picker(opened, "AO"))
    .toHaveAccessibleDescription("يلزم اختيار لاعب من القائمة.");
  expect(championship.writes).toEqual([]);
});

test("bout_medal_isForOneBoutOnly", async ({ network }) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");
  const medal = opened.screen.getByRole("checkbox");
  await userEvent.click(medal);
  await userEvent.fill(picker(opened, "AKA"), "أحمد");
  await userEvent.keyboard("{Tab}");
  await userEvent.fill(picker(opened, "AO"), "بدر");
  await userEvent.keyboard("{Enter}{Enter}");

  await expect.element(opened.screen.getByText(/أُضيفت المباراة/)).toBeVisible();
  await expect.element(medal).not.toBeChecked();
});

test("bout_nextPickedWhileSaving_stays", async ({ network }) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");
  let answer: (() => void) | undefined;
  network.use(
    http.post("/api/v1/kumite-games", async () => {
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return HttpResponse.json(
        { game: { id: "g9", settings: { durationMs: 180_000 } } },
        { status: 201 },
      );
    }),
  );
  await userEvent.fill(picker(opened, "AKA"), "أحمد");
  await userEvent.keyboard("{Tab}");
  await userEvent.fill(picker(opened, "AO"), "بدر");
  await userEvent.keyboard("{Enter}{Enter}");
  await expect
    .element(opened.screen.getByRole("button", { name: "جارٍ الحفظ…" }))
    .toBeVisible();

  await userEvent.fill(picker(opened, "AKA"), "عبد");
  await userEvent.keyboard("{Enter}");
  // The request may still be on its way: there is nothing to answer until the mock has it.
  await expect.poll(() => answer).toBeDefined();
  answer?.();

  await expect.element(picker(opened, "AO")).toHaveValue("");
  await expect.element(picker(opened, "AKA")).toHaveValue("عبد الرحمن");
});

test("setup_lockedMeanwhile_keepsThePanelForTheNextBout", async ({
  network,
}) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await userEvent.fill(picker(opened, addReferee), "ماجد");
  await userEvent.keyboard("{Enter}");
  await opened.gamesListed();

  championship.games = [aGame({ status: "FIGHTING" })];
  await opened.press("المباراة");
  await opened.press("الإعداد");
  await expect.element(opened.screen.getByText(/الإعداد مقفل/)).toBeVisible();
  await opened.gamesListed();
  championship.games = [aGame({ status: "APPROVED" })];
  await opened.press("التحقق مجددًا");

  await expect
    .element(
      opened.screen.getByRole("button", { name: "إزالة ماجد من الهيئة" }),
    )
    .toBeVisible();
});

test.for(["NOT_STARTED", "FIGHTING"] as const)(
  "setup_boutsNotReadAgain%s_saysTheLockIsUnsure",
  async (status, { network }) => {
    const championship = withGames(aGame({ status }));
    const opened = await openControlWindow(network, championship);
    await opened.press("الإعداد");
    await expect
      .element(
        opened.screen.getByRole("button", {
          name: status === "FIGHTING" ? "التحقق مجددًا" : "الحكام",
        }),
      )
      .toBeVisible();
    await opened.gamesListed();
    network.use(http.get("/api/v1/kumite-games", () => HttpResponse.error()));

    await opened.press(status === "FIGHTING" ? "التحقق مجددًا" : "الحكام");

    await expect
      .element(opened.screen.getByRole("alert"))
      .toMatchTextContent(/تعذّر التحقق من وجود مباراة جارية/);
  },
);

test("scoring_sidesSwappedInTheSettings_akaIsOnTheLeft", async ({
  network,
}) => {
  const opened = await openControlWindow(network, withGames(aGame()), "keeper");
  await expect.element(opened.screen.getByText("AKA")).toBeVisible();

  opened.settings.change({ leftSide: "AKA" });

  await expect
    .element(opened.screen.getByRole("listitem"))
    .toMatchTextContent(/أحمد علي.*بدر سالم/);
});

// The bout length. The fixture offers 2:00 and 3:00, and creates a bout at 3:00.

function lengthField({ screen }: Opened) {
  return screen.getByRole("combobox", { name: "مدة المباراة" });
}

/** Waits for the lengths to be read from a bout, then picks one. */
async function chooseLength(opened: Opened, label: string) {
  await expect
    .element(opened.screen.getByRole("option", { name: label }))
    .toBeInTheDocument();
  await userEvent.selectOptions(lengthField(opened), label);
}

async function enterBout(opened: Opened) {
  await userEvent.fill(picker(opened, "AKA"), "أحمد");
  await userEvent.keyboard("{Tab}");
  await userEvent.fill(picker(opened, "AO"), "بدر");
  await userEvent.keyboard("{Enter}{Enter}");
}

function waiting() {
  return aGame({ aka: "3" });
}
const retryLength = "إعادة المحاولة لضبط مدة أحمد علي ضد بدر سالم";

function conflict() {
  return http.put(
    "/api/v1/kumite-games/:id/settings",
    () => new HttpResponse(null, { status: 409 }),
    { once: true },
  );
}

test("length_another_isSetAfterCreatingAndCarriesToTheNextBout", async ({
  network,
}) => {
  const championship = withGames(waiting());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await expect.element(lengthField(opened)).toHaveValue("");

  await chooseLength(opened, "2:00");
  await enterBout(opened);

  await expect.element(opened.screen.getByText(/أُضيفت المباراة/)).toBeVisible();
  expect(championship.writes.map(({ method }) => method)).toEqual([
    "POST",
    "PUT",
  ]);
  expect(championship.writes[1]?.body).toMatchObject({
    durationMs: 120_000,
    expectedVersion: 1,
  });
  expect(championship.games[0]?.durationMs).toBe(120_000);
  await expect.element(lengthField(opened)).toHaveValue("120000");
  await expect
    .element(opened.screen.getByRole("option", { name: "الافتراضية (3:00)" }))
    .toBeInTheDocument();
});

test.for(["الافتراضية", "3:00"])(
  "length_%s_needsNoSecondWrite",
  async (label, { network }) => {
    const championship = withGames(waiting());
    const opened = await openControlWindow(network, championship);
    await opened.openSection("المباريات");

    await chooseLength(opened, label);
    await enterBout(opened);

    await expect
      .element(opened.screen.getByText(/أُضيفت المباراة/))
      .toBeVisible();
    expect(championship.writes.map(({ method }) => method)).toEqual(["POST"]);
  },
);

test("length_withNoBoutYet_offersTheDefaultAndSaysWhy", async ({ network }) => {
  const opened = await openControlWindow(network, withGames());
  await opened.openSection("المباريات");

  await expect.element(lengthField(opened)).toHaveValue("");
  await expect
    .element(opened.screen.getByText(/تظهر المدد الأخرى/))
    .toBeVisible();

  await enterBout(opened);

  // The new bout brings the backend's lengths.
  await expect
    .element(opened.screen.getByRole("option", { name: "2:00" }))
    .toBeInTheDocument();
  await expect
    .element(opened.screen.getByText(/تظهر المدد الأخرى/))
    .not.toBeInTheDocument();
});

test("length_edited_isSavedAlone", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);
  await expect.element(lengthField(opened)).toHaveValue("180000");

  await userEvent.selectOptions(lengthField(opened), "2:00");
  await opened.press("حفظ");

  await expect.element(opened.screen.getByText(/حُفظت المباراة/)).toBeVisible();
  expect(championship.writes.map(({ method }) => method)).toEqual(["PUT"]);
  expect(championship.games[0]?.durationMs).toBe(120_000);
});

test("length_conflictAfterCreating_saysSoAndRetriesOnlyTheLength", async ({
  network,
}) => {
  const championship = withGames(waiting());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await chooseLength(opened, "2:00");
  network.use(conflict());

  await enterBout(opened);

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/أحمد علي ضد بدر سالم.*لم تُضبط مدتها على 2:00/);
  await expect.element(picker(opened, "AKA")).toHaveValue("");

  await opened.press(retryLength);

  await expect.element(opened.screen.getByText(/حُفظت المباراة/)).toBeVisible();
  await expect
    .element(opened.screen.getByRole("alert"))
    .not.toBeInTheDocument();
  expect(championship.writes.map(({ method }) => method)).toEqual([
    "POST",
    "PUT",
  ]);
  expect(championship.games[0]?.durationMs).toBe(120_000);
});

test("length_notSet_staysSaidThroughAnEditThatLeavesTheLength", async ({
  network,
}) => {
  const championship = withGames(waiting());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await chooseLength(opened, "2:00");
  network.use(conflict());
  await enterBout(opened);
  await expect.element(opened.screen.getByRole("alert")).toBeVisible();

  await editFirstBout(opened);
  await userEvent.fill(picker(opened, addReferee), "هاني");
  await userEvent.keyboard("{Enter}");
  await opened.press("حفظ");

  await expect.element(opened.screen.getByText(/حُفظت المباراة/)).toBeVisible();
  await expect
    .element(opened.screen.getByRole("button", { name: retryLength }))
    .toBeVisible();
});

test("length_notSetAndStartedMeanwhile_saysItCannotChange", async ({
  network,
}) => {
  const championship = withGames(waiting());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await chooseLength(opened, "2:00");
  network.use(conflict());
  await enterBout(opened);
  await expect.element(opened.screen.getByRole("alert")).toBeVisible();

  championship.games = championship.games.map((game) =>
    game.id === "new-1" ? { ...game, status: "APPROVED" } : game,
  );
  await opened.press(retryLength);

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/بدأت المباراة/);
  await opened.press("تجاهل مدة أحمد علي ضد بدر سالم");
  await expect
    .element(opened.screen.getByRole("alert"))
    .not.toBeInTheDocument();
  expect(championship.writes.map(({ method }) => method)).toEqual(["POST"]);
});

test("length_conflictOnAnEdit_keepsTheFormAndSavesOnlyTheLength", async ({
  network,
}) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);
  await userEvent.fill(picker(opened, "AO"), "عبد");
  await userEvent.keyboard("{Enter}");
  await userEvent.selectOptions(lengthField(opened), "2:00");
  network.use(conflict());

  await opened.press("حفظ");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/لم تُحفظ المدة/);
  await expect.element(lengthField(opened)).toHaveValue("120000");

  await opened.press("حفظ");

  await expect.element(opened.screen.getByText(/حُفظت المباراة/)).toBeVisible();
  expect(championship.writes.map(({ method }) => method)).toEqual([
    "POST",
    "PUT",
  ]);
  expect(championship.games[0]).toMatchObject({ ao: "3", durationMs: 120_000 });
});

test("length_answerLostThenPutBack_isWrittenBack", async ({ network }) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);
  await userEvent.selectOptions(lengthField(opened), "2:00");
  // The write lands and its answer is lost.
  network.use(
    http.put(
      "/api/v1/kumite-games/:id/settings",
      () => {
        championship.games = [aGame({ durationMs: 120_000 })];
        return HttpResponse.error();
      },
      { once: true },
    ),
  );
  await opened.press("حفظ");
  await expect.element(opened.screen.getByRole("alert")).toBeVisible();

  await userEvent.selectOptions(lengthField(opened), "3:00");
  await opened.press("حفظ");

  await expect.element(opened.screen.getByText(/حُفظت المباراة/)).toBeVisible();
  expect(championship.games[0]?.durationMs).toBe(180_000);
});

test("length_createUnanswered_saysToCheckIt", async ({ network }) => {
  const opened = await openControlWindow(network, withGames(waiting()));
  await opened.openSection("المباريات");
  await chooseLength(opened, "2:00");
  network.use(http.post("/api/v1/kumite-games", () => HttpResponse.error()));

  await enterBout(opened);

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/وضبط مدتها/);
});

test("length_unread_saysSoAndReadsAgain", async ({ network }) => {
  const opened = await openControlWindow(network, withGames(waiting()));
  network.use(
    http.get("/api/v1/kumite-games/:id", () => HttpResponse.error(), {
      once: true,
    }),
  );
  await opened.openSection("المباريات");
  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/تعذّرت قراءة المدد الأخرى/);
  await expect
    .element(opened.screen.getByText(/تظهر المدد الأخرى/))
    .not.toBeInTheDocument();

  await opened.press("إعادة المحاولة");

  await expect
    .element(opened.screen.getByRole("option", { name: "2:00" }))
    .toBeInTheDocument();
});

test("length_retryFailsAgain_saysSo", async ({ network }) => {
  const opened = await openControlWindow(network, withGames(waiting()));
  await opened.openSection("المباريات");
  await chooseLength(opened, "2:00");
  network.use(conflict());
  await enterBout(opened);
  await expect.element(opened.screen.getByRole("alert")).toBeVisible();

  network.use(conflict());
  await opened.press(retryLength);

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/لم تُضبط بعد/);
});

test("length_startedBetweenAnEditsWrites_saysWhatWasSaved", async ({
  network,
}) => {
  const championship = withGames(aGame());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await editFirstBout(opened);
  await userEvent.fill(picker(opened, "AO"), "عبد");
  await userEvent.keyboard("{Enter}");
  await userEvent.selectOptions(lengthField(opened), "2:00");
  network.use(
    http.post(
      "/api/v1/kumite-games/:id/assignments",
      () => {
        championship.games = [aGame({ ao: "3", status: "FIGHTING" })];
        return HttpResponse.json({});
      },
      { once: true },
    ),
  );

  await opened.press("حفظ");

  await expect
    .element(opened.screen.getByText(/حُفظ اللاعبون والحكام، لكن المباراة بدأت/))
    .toBeInTheDocument();
});

test("length_notSetThenAnotherTried_retriesTheLaterOne", async ({
  network,
}) => {
  const championship = withGames(waiting());
  const opened = await openControlWindow(network, championship);
  await opened.openSection("المباريات");
  await chooseLength(opened, "2:00");
  network.use(conflict());
  await enterBout(opened);
  await expect.element(opened.screen.getByRole("alert")).toBeVisible();

  await editFirstBout(opened);
  await expect.element(lengthField(opened)).toHaveValue("180000");
  await userEvent.selectOptions(lengthField(opened), "2:00");
  await userEvent.selectOptions(lengthField(opened), "3:00");
  // Changed elsewhere, so that the choice needs its write.
  championship.games = championship.games.map((game) =>
    game.id === "new-1" ? { ...game, durationMs: 120_000 } : game,
  );
  network.use(conflict());
  await opened.press("حفظ");
  await expect
    .element(opened.screen.getByText(/لكن لم تُحفظ المدة/))
    .toBeVisible();
  await opened.press("إلغاء");

  await expect
    .element(opened.screen.getByRole("alert"))
    .toMatchTextContent(/على 3:00/);
});
