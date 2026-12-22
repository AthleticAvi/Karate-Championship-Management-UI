import type { SetupWorker } from "msw/browser";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import { expect, onTestFinished, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { createApiClient } from "../gateways/apiClient.ts";
import type { components } from "../gateways/apiSchema.ts";
import { listenForChosenGame } from "../gateways/chosenGame.ts";
import { App } from "./App.tsx";
import { createControlSession } from "./controlSession.ts";
import { createDisplayedGame } from "./displayedGame.ts";
import { cueClock, openLiveGame } from "./liveGame.ts";
import { controlParts } from "./testing/controlParts.ts";
import "./testing/appStyles.ts";
import { test } from "./testing/network.ts";
import { openControlWindow } from "./testing/openControlWindow.tsx";
import { unstoredSettings } from "./testing/settings.ts";
import { aScoredGame, type ScoredGame } from "./testing/scoredGameFixture.ts";

// Scoring a bout as the page builds it, from the key or the button to the request and back.

type GameView = components["schemas"]["KumiteGameResponse_Public"];

async function openBout(
  network: SetupWorker,
  start: Partial<GameView> = {},
  role: ScoredGame["account"]["role"] = "SCOREKEEPER",
) {
  const game = aScoredGame(start);
  game.account = { username: "keeper", role };
  const opened = await openControlWindow(network, game, "keeper");
  const { screen } = opened;
  if (start.status === "APPROVED" || start.status === "VOIDED") {
    await userEvent.click(screen.getByText(/^المنتهية/));
  }
  await userEvent.click(screen.getByRole("button", { name: /محمد/ }));
  // The halves of the desk, either side of the preview's.
  const ao = screen.getByRole("region", { name: "AO" }).first();
  const aka = screen.getByRole("region", { name: "AKA" }).last();
  await expect.element(aka).toBeVisible();
  return { ...opened, game, aka, ao, sent: () => sent(game) };
}

/** What was sent, but for the ids and the times. */
function sent({ writes }: ScoredGame) {
  return writes.map(({ path, body }) => [
    path,
    ...["side", "level", "action", "kind"]
      .map((field) => body[field])
      .filter((value) => value !== undefined),
  ]);
}

test("scoring_everyKeyAndItsButton_sendTheSameAction", async ({ network }) => {
  const { screen, aka, ao, sent: writes } = await openBout(network);
  const button = (at: typeof aka, name: string | RegExp) =>
    at.getByRole("button", { name });
  const start = screen.getByRole("button", { name: "بدء" });
  const stop = screen.getByRole("button", { name: "إيقاف" });
  const undo = screen.getByRole("button", { name: /^تراجع/ });
  const presses = [
    ["[Space]", start, ["clock-actions", "START"]],
    ["a", button(ao, /^Yuko/), ["scores", "AO", "YUKO"]],
    ["s", button(ao, /^Waza-ari/), ["scores", "AO", "WAZA_ARI"]],
    ["d", button(ao, /^Ippon/), ["scores", "AO", "IPPON"]],
    ["z", button(ao, /^Chui/), ["penalties", "AO", "CHUI"]],
    ["{Shift>}z{/Shift}", button(ao, "إزالة عقوبة"), ["amendments", "CANCEL"]],
    ["q", button(ao, /^Senshu/), ["senshu-records", "AO", "AWARDED"]],
    ["q", button(ao, /^Senshu/), ["senshu-records", "AO", "WITHDRAWN"]],
    ["j", button(aka, /^Yuko/), ["scores", "AKA", "YUKO"]],
    ["k", button(aka, /^Waza-ari/), ["scores", "AKA", "WAZA_ARI"]],
    ["l", button(aka, /^Ippon/), ["scores", "AKA", "IPPON"]],
    ["m", button(aka, /^Chui/), ["penalties", "AKA", "CHUI"]],
    ["{Shift>}m{/Shift}", button(aka, "إزالة عقوبة"), ["amendments", "CANCEL"]],
    ["p", button(aka, /^Senshu/), ["senshu-records", "AKA", "AWARDED"]],
    ["p", button(aka, /^Senshu/), ["senshu-records", "AKA", "WITHDRAWN"]],
    ["{Control>}z{/Control}", undo, ["amendments", "CANCEL"]],
    ["[Space]", stop, ["clock-actions", "PAUSE"]],
  ] as const;
  const actions = presses.map(([, , action]) => action);

  for (const [index, [keys]] of presses.entries()) {
    await userEvent.keyboard(keys);
    await expect.poll(writes).toHaveLength(index + 1);
  }
  expect(writes()).toEqual(actions);

  for (const [index, [, shown]] of presses.entries()) {
    await userEvent.click(shown);
    await expect.poll(writes).toHaveLength(actions.length + index + 1);
  }
  expect(writes().slice(actions.length)).toEqual(actions);
});

test("scoring_spaceOnAFocusedButton_worksTheClockOnly", async ({ network }) => {
  const { ao, sent: writes } = await openBout(network);
  await userEvent.click(ao.getByRole("button", { name: /^Yuko/ }));
  await expect.poll(writes).toHaveLength(1);

  await userEvent.keyboard("[Space]");
  await expect.poll(writes).toHaveLength(2);
  await userEvent.keyboard("[Space]");

  await expect.poll(writes).toHaveLength(3);
  expect(writes()).toEqual([
    ["scores", "AO", "YUKO"],
    ["clock-actions", "START"],
    ["clock-actions", "PAUSE"],
  ]);
});

test.for(["recording", "answer"] as const)(
  "scoring_startStillWaitingForIts_%s_isStoppedByTheNextPress",
  async (step, { network }) => {
    const { screen, game, sent: writes } = await openBout(network);
    let release: () => void = () => undefined;
    game.waits[step] = new Promise((resolve) => {
      release = resolve;
    });
    const button = (name: string) => screen.getByRole("button", { name });

    await userEvent.keyboard("[Space]");
    await expect.element(button("إيقاف")).toBeVisible();
    await expect.poll(writes).toHaveLength(1);
    if (step === "answer") {
      await expect.element(screen.getByText("الساعة تعمل")).toBeVisible();
    }
    await userEvent.keyboard("[Space]");
    // Impatient: it is the same stop still.
    await userEvent.keyboard("[Space]");
    await expect
      .element(screen.getByText("ما زال التسجيل السابق جاريًا، فلم يُكرَّر."))
      .toBeVisible();
    release();

    await expect.element(button("بدء")).toBeVisible();
    await expect.element(screen.getByText("الساعة متوقفة")).toBeVisible();
    expect(writes()).toEqual([
      ["clock-actions", "START"],
      ["clock-actions", "PAUSE"],
    ]);
  },
);

test("scoring_stopInsideADoubleClick_saysTheClockRunsOn", async ({
  network,
}) => {
  const { screen, sent: writes } = await openBout(network);
  const start = screen.getByRole("button", { name: "بدء" }).element();
  const click = (detail: number) =>
    start.dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));

  click(1);
  await expect.element(screen.getByText("الساعة تعمل")).toBeVisible();
  click(2);

  await expect.element(screen.getByText(/النقر المزدوج/)).toBeVisible();
  expect(writes()).toEqual([["clock-actions", "START"]]);
});

test("scoring_heldKeyAndDoubleClick_countOnce", async ({ network }) => {
  const { ao, sent: writes } = await openBout(network);
  const total = ao.getByRole("status");
  const yuko = ao.getByRole("button", { name: /^Yuko/ });

  await userEvent.keyboard("{a>5/}");
  await expect.element(total).toHaveTextContent("1");
  const heldEnter = new KeyboardEvent("keydown", {
    key: "Enter",
    code: "Enter",
    repeat: true,
    bubbles: true,
    cancelable: true,
  });
  yuko.element().dispatchEvent(heldEnter);
  await userEvent.dblClick(yuko);
  await expect.element(total).toHaveTextContent("2");
  await userEvent.keyboard("j");
  await expect.poll(() => writes().at(-1)).toEqual(["scores", "AKA", "YUKO"]);

  expect(heldEnter.defaultPrevented).toBe(true);
  expect(writes()).toHaveLength(3);
});

test("scoring_logEntry_isCancelledFromItsOwnButton", async ({ network }) => {
  const { screen, ao, game } = await openBout(network);
  await userEvent.keyboard("s");
  await userEvent.keyboard("j");
  await expect.poll(() => game.writes.length).toBe(2);

  await userEvent.click(
    screen.getByRole("button", { name: "إلغاء الأزرق، نقطتان" }),
  );

  await expect.element(ao.getByRole("status")).toHaveTextContent("0");
  expect(game.writes[2]?.body).toMatchObject({
    kind: "CANCEL",
    targetId: game.writes[0]?.body.id,
  });
  await expect.element(screen.getByText("ملغى")).toBeVisible();
});

test("scoring_refused_saysWhatWasNotDoneUntilDismissed", async ({
  network,
}) => {
  const { screen, game, sent: writes } = await openBout(network);
  game.answerNext = () => HttpResponse.json({ status: 409 }, { status: 409 });

  await userEvent.keyboard("a");

  const message = screen.getByText(/لم يقبل النظام.*الأزرق، نقطة$/);
  await expect.element(message).toBeVisible();
  // What works after it does not hide it.
  await userEvent.keyboard("j");
  await expect.poll(writes).toHaveLength(2);
  await expect.element(message).toBeVisible();
  // Nor does it hide why the next press was not taken.
  await userEvent.keyboard("{Shift>}z{/Shift}");
  await expect
    .element(screen.getByText(/^لا توجد عقوبة لإزالتها\. لم يقبل النظام/))
    .toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "إخفاء" }));
  await expect.element(message).not.toBeInTheDocument();
});

test("scoring_answerLost_sendsItAgainUnderTheSameId", async ({ network }) => {
  const { ao, game } = await openBout(network);
  game.answerNext = () => HttpResponse.error();

  await userEvent.keyboard("d");

  await expect.element(ao.getByRole("status")).toHaveTextContent("3");
  expect(game.writes).toHaveLength(2);
  expect(game.writes[1]?.body.id).toBe(game.writes[0]?.body.id);
});

test("scoring_signInExpires_comesBackToTheBoutAndWhatWasNotRecorded", async ({
  network,
}) => {
  const { screen, game, signIn, aka } = await openBout(network);
  game.answerNext = () => new HttpResponse(null, { status: 401 });

  await userEvent.keyboard("k");
  await expect.element(screen.getByLabelText("كلمة المرور")).toBeVisible();
  await signIn();

  await expect.element(aka).toBeVisible();
  await expect
    .element(screen.getByText(/لم يُسجَّل: الأحمر، نقطتان/))
    .toBeVisible();
});

const byPoints = {
  outcome: "WIN",
  winner: "AO",
  reason: "POINTS",
  bothDisqualified: false,
} as const;

test("scoring_end_confirmsTheSuggestedWinnerOnTheVersionShown", async ({
  network,
}) => {
  const {
    screen,
    game,
    sent: writes,
  } = await openBout(network, {
    status: "TIME_UP",
    version: 7,
    mainClock: { running: false, remainingMs: 0 },
    suggestedResult: byPoints,
  });
  await expect
    .element(screen.getByText("المقترح: الأزرق، بالنقاط"))
    .toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "إنهاء المباراة" }));
  const question = screen.getByRole("dialog", { name: "إنهاء المباراة؟" });
  await expect.element(question).toBeVisible();
  // Neither a late Space nor a late Enter answers it, and no key scores behind it.
  await userEvent.keyboard("[Space]");
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("a");
  await expect.element(question).toBeVisible();
  await expect
    .element(question.getByRole("radio", { name: /AO/ }))
    .toBeChecked();
  expect(writes()).toEqual([]);
  await userEvent.click(
    question.getByRole("button", { name: "إنهاء وإعلان النتيجة" }),
  );

  await expect
    .element(screen.getByText("انتهت المباراة", { exact: true }))
    .toBeVisible();
  expect(game.writes).toMatchObject([
    {
      path: "endings",
      body: { ...byPoints, expectedVersion: 7, timeShownMs: 0 },
    },
  ]);
});

test("scoring_endAskedJustAsTimeRunsOut_stillStartsFromTheSuggestion", async ({
  network,
}) => {
  const { screen, game } = await openBout(network, {
    status: "FIGHTING",
    mainClock: { running: true, remainingMs: 1500 },
  });
  // The read at zero, whose answer is held back until the question is open.
  let release: () => void = () => undefined;
  const isOpened = new Promise<void>((resolve) => {
    release = resolve;
  });
  network.use(
    http.get("/api/v1/kumite-games/game-1/full-view", async () => {
      await isOpened;
      return HttpResponse.json({
        ...game.view,
        status: "TIME_UP",
        serverTime: "2027-01-02T09:00:02Z",
        mainClock: { running: false, remainingMs: 0 },
        suggestedResult: byPoints,
      });
    }),
  );
  const end = screen.getByRole("button", { name: "إنهاء المباراة" });
  await expect
    .element(end, { timeout: 5000 })
    .toHaveAttribute("aria-disabled", "false");
  await userEvent.click(end);
  await expect.element(screen.getByRole("dialog")).toBeVisible();

  release();

  await expect.element(screen.getByRole("radio", { name: /AO/ })).toBeChecked();
});

test("scoring_endForTheOtherSide_needsAReasonFirst", async ({ network }) => {
  const { screen, game } = await openBout(network, {
    status: "TIME_UP",
    suggestedResult: byPoints,
  });
  await userEvent.click(screen.getByRole("button", { name: "إنهاء المباراة" }));
  const question = screen.getByRole("dialog");
  const submit = question.getByRole("button", {
    name: "إنهاء وإعلان النتيجة",
  });

  await userEvent.click(question.getByRole("radio", { name: /AKA/ }));
  await expect.element(submit).toHaveAttribute("aria-disabled", "true");
  await userEvent.selectOptions(question.getByLabelText("السبب"), "انسحاب");
  await userEvent.click(submit);

  await expect
    .poll(() => game.writes[0]?.body)
    .toMatchObject({ winner: "AKA", reason: "KIKEN" });
});

test("scoring_endOnAChangedBout_recordsNothingAndShowsItAsItStands", async ({
  network,
}) => {
  const { screen, game, aka } = await openBout(network, {
    status: "TIME_UP",
    suggestedResult: byPoints,
  });
  await userEvent.click(screen.getByRole("button", { name: "إنهاء المباراة" }));
  game.answerNext = () => {
    game.view = {
      ...game.view,
      version: 20,
      aka: { ...game.view.aka, total: 6 },
    };
    return HttpResponse.json(
      { status: 409, current: game.view },
      { status: 409 },
    );
  };

  await userEvent.click(
    screen.getByRole("button", { name: "إنهاء وإعلان النتيجة" }),
  );

  await expect
    .element(screen.getByText(/تغيّرت المباراة قبل ذلك.*إنهاء المباراة/))
    .toBeVisible();
  await expect.element(aka.getByRole("status")).toHaveTextContent("6");
  await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
});

test("scoring_clockRunning_asksToStopItBeforeTheEnd", async ({ network }) => {
  const { screen } = await openBout(network, {
    status: "FIGHTING",
    mainClock: { running: true, remainingMs: 90_000 },
  });

  await userEvent.click(
    screen.getByRole("button", { name: "إنهاء المباراة" }),
    { force: true },
  );

  await expect
    .element(screen.getByText("الساعة تعمل. يلزم إيقافها أولًا."))
    .toBeVisible();
  await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
});

test("scoring_clockRunning_isNotLeftForAnotherView", async ({ network }) => {
  const { screen, press } = await openBout(network, {
    status: "FIGHTING",
    mainClock: { running: true, remainingMs: 90_000 },
  });

  await press("الخيارات");
  await press("تسجيل الخروج");

  await expect
    .element(screen.getByText("الساعة تعمل. يلزم إيقافها أولًا."))
    .toBeVisible();
  await userEvent.keyboard("[Space]");
  await expect.element(screen.getByText("الساعة متوقفة")).toBeVisible();
  await press("الخيارات");
  await expect
    .element(screen.getByRole("heading", { name: "الخيارات" }))
    .toBeVisible();
});

test("scoring_sidesSwapped_swapsTheHalvesAndKeepsEachAthletesKeys", async ({
  network,
}) => {
  const { aka, ao, settings, sent: writes } = await openBout(network);
  const left = (half: typeof aka) =>
    half.element().getBoundingClientRect().left;
  expect(left(ao)).toBeLessThan(left(aka));

  settings.change({ leftSide: "AKA" });

  await expect.poll(() => left(aka) < left(ao)).toBe(true);
  await userEvent.keyboard("a");
  await expect.poll(writes).toEqual([["scores", "AO", "YUKO"]]);
});

test("scoring_clockStoppedByTheBackend_asksForTheTimeUntilItIsSet", async ({
  network,
}) => {
  const game = aScoredGame({
    status: "FIGHTING",
    mainClock: { running: false, remainingMs: 72_000 },
    clockActions: [
      {
        timer: "MAIN",
        side: null,
        action: "PAUSE",
        timeShownMs: 72_000,
        amountMs: null,
        pauseReason: null,
        meta: { id: "recover-1", order: 1, recordedAt: "2027-01-02T09:00:00Z" },
      },
    ],
  });
  game.interruptionIds = ["recover-1"];
  const { screen } = await openControlWindow(network, game, "keeper");
  await userEvent.click(screen.getByRole("button", { name: /محمد/ }));
  const message = screen.getByText(/توقف النظام أثناء المباراة/);
  await expect.element(message).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "ضبط الوقت" }));
  await expect.element(screen.getByLabelText("الدقائق")).toHaveFocus();
  // Still held from opening it: it sets nothing.
  const heldEnter = new KeyboardEvent("keydown", {
    key: "Enter",
    repeat: true,
    bubbles: true,
    cancelable: true,
  });
  screen.getByLabelText("الدقائق").element().dispatchEvent(heldEnter);
  expect(heldEnter.defaultPrevented).toBe(true);
  await userEvent.keyboard("0{Tab}0{Enter}");
  await expect.element(screen.getByText(/بين 0:01 و59:59/)).toBeVisible();
  await userEvent.fill(screen.getByLabelText("الدقائق"), "١");
  await userEvent.fill(screen.getByLabelText("الثواني"), "٠٥");
  await userEvent.keyboard("{Enter}");

  await expect.element(message).not.toBeInTheDocument();
  expect(game.writes).toMatchObject([
    {
      path: "clock-actions",
      body: { action: "SET_TIME", amountMs: 65_000, expectedVersion: 1 },
    },
  ]);
});

/** A display beside the control window, following the bout chosen there. */
async function openDisplay() {
  const controlSession = createControlSession();
  const display = await render(
    <MemoryRouter initialEntries={["/display"]}>
      <App
        controlSession={controlSession}
        {...controlParts(controlSession)}
        settings={unstoredSettings()}
        displayedGame={createDisplayedGame({
          openGame: (gameId) => openLiveGame(createApiClient(), gameId),
          listenForChosenGame,
          cueClock,
          cueTiming: { bannerMs: 2500, bannerMinMs: 1000 },
          firstGameId: undefined,
        })}
      />
    </MemoryRouter>,
  );
  return page.elementLocator(display.container);
}

test("scoring_boutChosen_isAnimatedOnTheDisplayAndStillOnTheDesk", async ({
  network,
}) => {
  const { screen } = await openBout(network);
  const display = await openDisplay();
  const shown = display.getByRole("region", { name: "AO" });
  await expect.element(shown).toMatchTextContent("Omar");

  // By key: the display drawn here lies over the desk's buttons.
  await userEvent.keyboard("d");

  const total = shown.getByText("3", { exact: true });
  await expect.element(total).toBeVisible();
  expect(total.element().getAnimations()).toHaveLength(1);
  // The desk shows the same score twice: its own number and the thumbnail's.
  const thumbnail = page
    .elementLocator(screen.container)
    .getByRole("region", { name: "AO" })
    .last();
  await expect
    .element(thumbnail.getByText("3", { exact: true }))
    .toBeInTheDocument();
  expect(thumbnail.element().getAnimations({ subtree: true })).toEqual([]);
});

test("scoring_laptopScreen_holdsEverythingWithoutScrolling", async ({
  network,
}) => {
  const { screen, sent: writes } = await openBout(network);
  await page.viewport(1366, 690);
  for (const [index, letter] of ["a", "s", "d", "j", "k", "l"].entries()) {
    await userEvent.keyboard(letter);
    await expect.poll(writes).toHaveLength(index + 1);
  }

  const root = document.documentElement;
  expect(root.scrollHeight).toBeLessThanOrEqual(root.clientHeight);
  expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  screen
    .getByRole("button")
    .elements()
    .forEach((button) => {
      const { width, height } = button.getBoundingClientRect();
      expect(
        Math.min(width, height),
        button.textContent,
      ).toBeGreaterThanOrEqual(44);
    });
});

test("scoring_boutFillsUp_nothingOnTheDeskMoves", async ({ network }) => {
  const { screen, aka, sent: writes } = await openBout(network);
  await page.viewport(1366, 690);
  const places = () =>
    [
      aka,
      aka.getByRole("button", { name: /^Yuko/ }),
      aka.getByRole("button", { name: "إزالة عقوبة" }),
      screen.getByRole("timer").first(),
      screen.getByRole("button", { name: /^تراجع/ }),
      screen.getByRole("button", { name: "فتح شاشة العرض" }),
    ].map((locator) => {
      const { x, y, width, height } = locator.element().getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    });
  const before = places();

  for (const [index, key] of ["k", "m", "m", "m", "p", "a"].entries()) {
    await userEvent.keyboard(key);
    await expect.poll(writes).toHaveLength(index + 1);
  }
  await expect.element(aka.getByText("Hansoku Chui")).toBeVisible();

  expect(places()).toEqual(before);
});

test("scoring_admin_voidsAnAbandonedBoutWithAReason", async ({ network }) => {
  const { screen, game, press } = await openBout(
    network,
    { status: "FIGHTING", version: 3 },
    "ADMIN",
  );
  await press("إنهاء المباراة");
  await press("إلغاء المباراة…");
  const question = screen.getByRole("dialog", { name: "إلغاء المباراة؟" });
  await expect.element(question.getByLabelText("سبب الإلغاء")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(question.getByText("يلزم إدخال السبب.")).toBeVisible();

  await userEvent.keyboard("توقفت المباراة{Enter}");

  await expect
    .element(screen.getByText("أُلغيت المباراة").first())
    .toBeVisible();
  expect(game.writes).toMatchObject([
    {
      path: "status-changes",
      body: { kind: "VOID", reason: "توقفت المباراة", expectedVersion: 3 },
    },
  ]);
});

test("scoring_scorekeeper_isNotOfferedToVoid", async ({ network }) => {
  const { screen, press } = await openBout(network, { status: "FIGHTING" });

  await press("إنهاء المباراة");

  await expect
    .element(screen.getByRole("button", { name: "إنهاء وإعلان النتيجة" }))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "إلغاء المباراة…" }))
    .not.toBeInTheDocument();
});

const wonByAo = {
  status: "APPROVED",
  version: 7,
  mainClock: { running: false, remainingMs: 0 },
  currentResult: {
    ...byPoints,
    suggested: null,
    meta: { id: "result-1", order: 1, recordedAt: "2027-01-02T09:00:00Z" },
  },
  suggestedResult: byPoints,
} as const satisfies Partial<GameView>;

const reopenOpener = "إعادة فتح المباراة…";
const adminCanReopen = "يمكن للمشرف إعادة فتح المباراة.";

async function answerReopen(
  { screen, press }: Awaited<ReturnType<typeof openBout>>,
  reason: string,
) {
  await press(reopenOpener);
  const question = screen.getByRole("dialog", {
    name: "إعادة فتح المباراة؟",
  });
  await expect
    .element(question.getByLabelText("سبب إعادة الفتح"))
    .toHaveFocus();
  await userEvent.keyboard(`${reason}{Enter}`);
  return question;
}

test("scoring_admin_reopensAFinishedBoutCorrectsItAndEndsItAgain", async ({
  network,
}) => {
  const bout = await openBout(network, wonByAo, "ADMIN");
  const { screen, game, press, aka } = bout;

  const question = await answerReopen(bout, "");
  await expect.element(question.getByText("يلزم إدخال السبب.")).toBeVisible();
  expect(game.writes).toEqual([]);
  await userEvent.keyboard("فائز خاطئ{Enter}");

  await expect
    .element(
      screen.getByText(/^تم: إعادة فتح المباراة\..*0:00.*يلزم ضبط الوقت أولًا/),
    )
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: reopenOpener }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("l");
  await expect.element(aka.getByRole("status")).toHaveTextContent("3");
  await userEvent.keyboard("{Control>}z{/Control}");
  await expect.element(aka.getByRole("status")).toHaveTextContent("0");
  await press("إنهاء المباراة");
  await userEvent.click(screen.getByRole("radio", { name: /AKA/ }));
  await userEvent.selectOptions(screen.getByLabelText("السبب"), "قرار الحكام");
  await press("إنهاء وإعلان النتيجة");

  await expect
    .element(screen.getByText("انتهت المباراة", { exact: true }))
    .toBeVisible();
  expect(game.writes).toMatchObject([
    {
      path: "status-changes",
      body: { kind: "REOPEN", reason: "فائز خاطئ", expectedVersion: 7 },
    },
    {
      path: "status-changes",
      body: { kind: "REOPEN", reason: "فائز خاطئ", expectedVersion: 8 },
    },
    { path: "scores" },
    { path: "amendments" },
    {
      path: "endings",
      body: { winner: "AKA", reason: "HANTEI", expectedVersion: 11 },
    },
  ]);
});

test("scoring_reopened_theDisplayLeavesTheWinner", async ({ network }) => {
  const bout = await openBout(network, wonByAo, "ADMIN");
  await bout.press(reopenOpener);
  const display = await openDisplay();
  const winner = display.getByText("الفائز");
  await expect.element(winner).toBeVisible();

  // By key: the display drawn here lies over the question.
  await userEvent.keyboard("فائز خاطئ{Enter}");

  await expect.element(winner).not.toBeInTheDocument();
  await expect.element(display.getByText("انتهى الوقت")).toBeVisible();
});

test("scoring_scorekeeperOnAFinishedBout_isToldAnAdminCanReopenIt", async ({
  network,
}) => {
  const { screen } = await openBout(network, wonByAo);

  await expect.element(screen.getByText(adminCanReopen)).toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: reopenOpener }))
    .not.toBeInTheDocument();
});

test("scoring_voidedBout_offersNoReopening", async ({ network }) => {
  const { screen } = await openBout(network, { status: "VOIDED" }, "ADMIN");

  await expect
    .element(screen.getByRole("button", { name: "إنهاء المباراة" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect
    .element(screen.getByRole("button", { name: reopenOpener }))
    .not.toBeInTheDocument();
});

test("scoring_reopenOnAChangedBout_saysSoAndShowsItAsItStands", async ({
  network,
}) => {
  const bout = await openBout(network, wonByAo, "ADMIN");
  const { screen, game, aka } = bout;
  game.answerNext = () => {
    game.view = {
      ...game.view,
      status: "TIME_UP",
      currentResult: null,
      version: 20,
      aka: { ...game.view.aka, total: 6 },
    };
    return HttpResponse.json(
      { status: 409, current: game.view },
      { status: 409 },
    );
  };

  await answerReopen(bout, "فائز خاطئ");

  await expect
    .element(screen.getByText(/تغيّرت المباراة قبل ذلك.*إعادة فتح المباراة/))
    .toBeVisible();
  await expect.element(aka.getByRole("status")).toHaveTextContent("6");
  expect(game.writes).toHaveLength(1);
});

test("scoring_reopenRefused_saysSoAndTheBoutStaysOver", async ({ network }) => {
  const bout = await openBout(network, wonByAo, "ADMIN");
  bout.game.answerNext = () =>
    HttpResponse.json({ status: 403 }, { status: 403 });

  await answerReopen(bout, "فائز خاطئ");

  await expect
    .element(bout.screen.getByText(/لم يقبل النظام.*إعادة فتح المباراة/))
    .toBeVisible();
  await expect
    .element(bout.screen.getByText("انتهت المباراة", { exact: true }))
    .toBeVisible();
});

test("scoring_reopeningStoppedHalfway_isFinishedFromTheSameButton", async ({
  network,
}) => {
  const bout = await openBout(
    network,
    { ...wonByAo, status: "DECIDED" },
    "ADMIN",
  );
  const { screen, game } = bout;

  await answerReopen(bout, "فائز خاطئ");

  await expect
    .element(screen.getByText(/^تم: إعادة فتح المباراة/))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "إنهاء المباراة" }))
    .toBeVisible();
  expect(game.writes).toMatchObject([
    { path: "status-changes", body: { kind: "REOPEN", expectedVersion: 7 } },
  ]);
});

test("scoring_displayBlocked_saysSoUntilTheNextPress", async ({ network }) => {
  vi.spyOn(window, "open").mockReturnValue(null);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const { screen, game, press } = await openBout(network);
  await press("فتح شاشة العرض");
  await expect.element(screen.getByText(/منع المتصفح فتح/)).toBeVisible();

  game.answerNext = () => HttpResponse.json({ status: 409 }, { status: 409 });
  await userEvent.keyboard("a");

  await expect.element(screen.getByText(/لم يقبل النظام/)).toBeVisible();
});

test("scoring_timeLeftAsItWas_isSetToTheMillisecond", async ({ network }) => {
  const { game, press } = await openBout(network, {
    status: "FIGHTING",
    mainClock: { running: false, remainingMs: 71_400 },
  });

  await press("ضبط الوقت");
  await userEvent.keyboard("{Enter}");

  await expect
    .poll(() => game.writes[0]?.body)
    .toMatchObject({ action: "SET_TIME", amountMs: 71_400 });
});

test(
  "scoring_stopLostAsTheBackendRestarts_putsTheTimeFirstAndStartsOnlyAfterIt",
  { timeout: 20_000 },
  async ({ network }) => {
    const { screen, game, press } = await openBout(network, {
      status: "FIGHTING",
      mainClock: { running: true, remainingMs: 146_000 },
    });
    const lose = () => {
      game.answerNext = lose;
      return HttpResponse.error();
    };
    game.answerNext = lose;
    await userEvent.keyboard("[Space]");
    await expect.poll(() => game.writes.length).toBeGreaterThan(0);

    // Back again, with the clock stopped at the entry recorded last.
    game.interruptionIds = ["recover-1"];
    game.view = {
      ...game.view,
      version: 2,
      mainClock: { running: false, remainingMs: 168_000 },
      clockActions: [
        {
          timer: "MAIN",
          side: null,
          action: "PAUSE",
          timeShownMs: 168_000,
          amountMs: null,
          pauseReason: null,
          meta: {
            id: "recover-1",
            order: 1,
            recordedAt: "2027-01-02T09:00:00Z",
          },
        },
      ],
    };
    const both = /^توقف النظام أثناء المباراة.*لم يصل رد.*إيقاف الساعة/;
    await expect
      .element(screen.getByText(both), { timeout: 10_000 })
      .toBeVisible();
    game.answerNext = undefined;
    game.writes.length = 0;

    const start = screen.getByRole("button", { name: "بدء" });
    await expect.element(start).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("[Space]");
    await expect
      .element(screen.getByText(/^توقف النظام أثناء المباراة.*لم تبدأ الساعة/))
      .toBeVisible();
    // Hiding what failed does not hide that the time may be wrong.
    await press("إخفاء");
    await expect.element(screen.getByText(/لم يصل رد/)).not.toBeInTheDocument();
    await expect
      .element(screen.getByText(/توقف النظام أثناء المباراة/))
      .toBeVisible();
    expect(game.writes).toEqual([]);

    // Left as it is, the time is confirmed.
    await press("ضبط الوقت");
    await userEvent.keyboard("{Enter}");
    await expect.element(screen.getByText("تم: ضبط الوقت.")).toBeVisible();
    await userEvent.keyboard("[Space]");
    await expect.element(screen.getByText("الساعة تعمل")).toBeVisible();
    expect(game.writes).toMatchObject([
      { body: { action: "SET_TIME", amountMs: 168_000 } },
      { body: { action: "START" } },
    ]);
  },
);

test("scoring_keysGoToAnotherWindow_isSaidAroundTheDeskAndMovesNothing", async ({
  network,
}) => {
  const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const { screen, press } = await openBout(network);
  await page.viewport(1366, 690);
  const said = screen.getByRole("alert").filter({ hasText: /المفاتيح لا تصل/ });
  const buttons = () => screen.getByRole("button").elements();
  const places = () =>
    buttons().map((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    });
  const before = places();
  await expect.element(said).not.toBeInTheDocument();

  hasFocus.mockReturnValue(false);
  window.dispatchEvent(new Event("blur"));
  await expect.element(said).toBeVisible();
  expect(places()).toEqual(before);
  expect(said.element().getBoundingClientRect().width).toBeGreaterThan(1300);
  const root = document.documentElement;
  expect(root.scrollHeight).toBeLessThanOrEqual(root.clientHeight);
  expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  // No button is under any of it: a stop is still one click away.
  const band = said.element().getBoundingClientRect();
  buttons().forEach((button) => {
    const { x, y, width, height, bottom } = button.getBoundingClientRect();
    expect(y >= band.bottom || bottom <= band.top, button.textContent).toBe(
      true,
    );
    const onTop = document.elementFromPoint(x + width / 2, y + height / 2);
    expect(button.contains(onTop), button.textContent).toBe(true);
  });

  // A question over the view says it too.
  await press("ضبط الوقت");
  const question = screen.getByRole("dialog", { name: "ضبط الوقت" });
  await expect.element(question.getByText(/المفاتيح لا تصل/)).toBeVisible();

  hasFocus.mockReturnValue(true);
  window.dispatchEvent(new Event("focus"));
  await expect
    .element(screen.getByText(/المفاتيح لا تصل/))
    .not.toBeInTheDocument();
});

test("scoring_spaceInTheTimeFields_leavesTheTimeAsItWas", async ({
  network,
}) => {
  const { screen, game, press } = await openBout(network, {
    status: "FIGHTING",
    mainClock: { running: false, remainingMs: 168_000 },
  });
  await press("ضبط الوقت");
  await expect.element(screen.getByLabelText("الدقائق")).toHaveFocus();

  await userEvent.keyboard("[Space]{Tab}[Space]");
  await expect.element(screen.getByLabelText("الدقائق")).toHaveValue("2");
  await expect.element(screen.getByLabelText("الثواني")).toHaveValue("48");
  // On a button it still presses it.
  await userEvent.keyboard("{Tab}[Space]");
  await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
  expect(game.writes).toEqual([]);

  await press("ضبط الوقت");
  await userEvent.keyboard("[Space]{Enter}");
  await expect
    .poll(() => game.writes[0]?.body)
    .toMatchObject({ action: "SET_TIME", amountMs: 168_000 });
});

test.for(["الدقائق", "الثواني"])(
  "scoring_timeFieldLeftEmpty_%s_isRefusedWithAMessage",
  async (field, { network }) => {
    const { screen, game, press } = await openBout(network, {
      status: "FIGHTING",
      mainClock: { running: false, remainingMs: 168_000 },
    });
    await press("ضبط الوقت");
    await userEvent.clear(screen.getByLabelText(field));
    await userEvent.keyboard("{Enter}");

    await expect.element(screen.getByText(/بين 0:01 و59:59/)).toBeVisible();
    await expect.element(screen.getByRole("dialog")).toBeVisible();
    expect(game.writes).toEqual([]);
  },
);
