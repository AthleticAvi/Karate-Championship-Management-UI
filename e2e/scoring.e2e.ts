import type {
  APIRequestContext,
  Browser,
  BrowserContext,
  Page,
} from "@playwright/test";
import { expect, test, type Credentials } from "./fixtures.ts";

// Whole bouts against the real backend, with the display following in a window of its own.

const games = "/api/v1/kumite-games";

async function postAsAdmin<Answer>(
  request: APIRequestContext,
  { username, password }: Credentials,
  path: string,
  data: object,
): Promise<Answer> {
  const token = btoa(`${username}:${password}`);
  const response = await request.post(path, {
    data,
    headers: { authorization: `Basic ${token}` },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json()) as Answer;
}

// A bout left in progress keeps setup locked for the tests after it.
test.afterEach(async ({ request, adminCredentials }) => {
  const inProgress = await request.get(
    `${games}?status=FIGHTING&status=TIME_UP&status=DECIDED`,
  );
  const { content } = (await inProgress.json()) as {
    content: readonly { id: string }[];
  };
  for (const { id } of content) {
    const { version } = (await (
      await request.get(`${games}/${id}`)
    ).json()) as { version: number };
    await postAsAdmin(
      request,
      adminCredentials,
      `${games}/${id}/status-changes`,
      {
        id: crypto.randomUUID(),
        kind: "VOID",
        reason: "end of the test",
        expectedVersion: version,
      },
    );
  }
});

/** A new bout, the control window on it, and the display that window opened. */
async function openBout(
  browser: Browser,
  request: APIRequestContext,
  admin: Credentials,
  settings: object = {},
) {
  // Names no other bout has, so the list finds this one.
  const stamp = String(Date.now());
  const register = async (name: string) =>
    (
      await postAsAdmin<{ id: string }>(request, admin, "/api/v1/athletes", {
        name,
      })
    ).id;
  const { game } = await postAsAdmin<{
    game: { id: string; version: number; settings: object };
  }>(request, admin, games, {
    format: "ELIMINATION",
    medalGame: false,
    extraGame: false,
    akaAthleteId: await register(`أحمر ${stamp}`),
    aoAthleteId: await register(`أزرق ${stamp}`),
    panel: [],
  });
  if (Object.keys(settings).length > 0) {
    const { rulebookVersion, panelLimit, pauseDelayLimitMs, ...current } =
      game.settings as Record<string, unknown>;
    expect([rulebookVersion, panelLimit, pauseDelayLimitMs]).toHaveLength(3);
    const response = await request.put(`${games}/${game.id}/settings`, {
      data: { ...current, ...settings, expectedVersion: game.version },
      headers: {
        authorization: `Basic ${btoa(`${admin.username}:${admin.password}`)}`,
      },
    });
    expect(response.ok(), await response.text()).toBe(true);
  }

  const context = await browser.newContext({
    viewport: { width: 1366, height: 690 },
  });
  const control = await context.newPage();
  await control.goto("/control");
  await control.getByLabel("اسم المستخدم").fill(admin.username);
  await control.getByLabel("كلمة المرور").fill(admin.password);
  await control.keyboard.press("Enter");
  await control.getByRole("button", { name: new RegExp(stamp) }).click();
  const [display] = await Promise.all([
    context.waitForEvent("page"),
    control.getByRole("button", { name: "فتح شاشة العرض" }).click(),
  ]);
  await control.bringToFront();
  return { context, control, display, gameId: game.id };
}

function half(page: Page, side: "AKA" | "AO") {
  return page
    .getByRole("region", { name: side })
    .filter({ has: page.getByRole("button") });
}

/** The undo of an entry in its log: its side's own undo can have the same name. */
function logEntry(page: Page, entry: string) {
  return page
    .getByRole("list")
    .getByRole("button", { name: `تراجع عن ${entry}`, exact: true });
}

function onDisplay(display: Page, side: "AKA" | "AO") {
  return display.getByRole("region", { name: side });
}

/** Notes what the display animates, and each banner it adds, from now on. */
async function recordPlays(display: Page) {
  const plays = await display.evaluateHandle(() => {
    const noted: string[] = [];
    document.addEventListener("animationstart", ({ target }) => {
      noted.push(target instanceof Element ? target.textContent : "");
    });
    new MutationObserver((changes) => {
      changes
        .flatMap(({ addedNodes }) => [...addedNodes])
        .map(({ textContent }) => textContent ?? "")
        .filter((text) => /Yuko|Waza-ari|Ippon|Hajime|Yame/.test(text))
        .forEach((text) => noted.push(text));
    }).observe(document.body, { childList: true, subtree: true });
    return noted;
  });
  let taken = 0;
  return {
    /** What was noted since the last call. */
    take: async () => {
      const all = await plays.jsonValue();
      const news = all.slice(taken);
      taken = all.length;
      return news;
    },
    /** Once nothing on the display moves any more. */
    settled: () =>
      expect
        .poll(() => display.evaluate(() => document.getAnimations().length), {
          timeout: 10_000,
        })
        .toBe(0),
  };
}

test("scoring_wholeBoutByKeyboard_endsWithTheWinnerOnTheDisplay", async ({
  browser,
  request,
  adminCredentials,
}) => {
  const { control, display } = await openBout(
    browser,
    request,
    adminCredentials,
    { durationMs: 4000 },
  );
  const { keyboard } = control;
  const ao = half(control, "AO");
  const aka = half(control, "AKA");
  await expect(display.getByRole("timer")).toHaveText("0:04");

  await keyboard.press("Space");
  await expect(control.getByText("الساعة تعمل")).toBeVisible();
  await keyboard.press("Space");
  await expect(control.getByText("الساعة متوقفة")).toBeVisible();
  await expect(display.getByText("إيقاف مؤقت")).toBeVisible();

  await keyboard.press("KeyS");
  await keyboard.press("KeyQ");
  await keyboard.press("KeyJ");
  await keyboard.press("KeyM");
  await keyboard.press("KeyM");
  await expect(
    onDisplay(display, "AO").getByText("2", { exact: true }),
  ).toBeVisible();
  await expect(onDisplay(display, "AO").getByText("Senshu")).toBeVisible();
  await expect(
    onDisplay(display, "AKA").locator("li[data-given=true]"),
  ).toHaveCount(2);

  // A wrong key is one more key to take back: a penalty, a score and Senshu.
  await keyboard.press("Shift+KeyM");
  await keyboard.press("KeyL");
  await expect(aka.getByRole("status")).toHaveText("4");
  await keyboard.press("Control+KeyZ");
  await expect(aka.getByRole("status")).toHaveText("1");
  await keyboard.press("KeyQ");
  await expect(onDisplay(display, "AO").getByText("Senshu")).toHaveCount(0);
  await keyboard.press("Control+KeyZ");
  await expect(onDisplay(display, "AO").getByText("Senshu")).toBeVisible();
  await expect(
    onDisplay(display, "AKA").locator("li[data-given=true]"),
  ).toHaveCount(1);
  await expect(
    onDisplay(display, "AKA").getByText("1", { exact: true }),
  ).toBeVisible();

  await keyboard.press("Space");
  await expect(
    control.getByText("انتهى الوقت", { exact: true }).first(),
  ).toBeVisible();
  // The clock is over: a start changes nothing and says so.
  await keyboard.press("Space");
  await expect(control.getByText(/انتهى الوقت، فلم تبدأ الساعة/)).toBeVisible();
  await expect(ao.getByRole("status")).toHaveText("2");

  await control.getByRole("button", { name: "إنهاء المباراة" }).last().focus();
  await keyboard.press("Enter");
  await expect(control.getByRole("radio", { name: /AO/ })).toBeChecked();
  await keyboard.press("Tab");
  await keyboard.press("Enter");

  await expect(
    control.getByText("انتهت المباراة", { exact: true }),
  ).toBeVisible();
  await expect(onDisplay(display, "AO").getByText("الفائز")).toBeVisible();
  await expect(display.getByText("بالنقاط")).toBeVisible();
});

test("scoring_timeAdded_takesTheBoutUpAgainAfterZeroAndRunsOnWhileItRuns", async ({
  browser,
  request,
  adminCredentials,
}) => {
  const { control, display } = await openBout(
    browser,
    request,
    adminCredentials,
    { durationMs: 1000 },
  );
  const { keyboard } = control;
  const clock = display.getByRole("timer");
  const add = (seconds: number) =>
    control
      .getByRole("button", { name: new RegExp(`\\+${String(seconds)}`) })
      .click();
  await keyboard.press("Space");
  await expect(display.getByText("انتهى الوقت")).toBeVisible();
  // For a second past zero the backend still takes the clock as running.
  await control.waitForTimeout(1500);

  await add(10);
  await expect(clock).toHaveText("0:10");
  await expect(display.getByText("إيقاف مؤقت")).toBeVisible();
  await keyboard.press("Space");
  await expect(control.getByText("الساعة تعمل")).toBeVisible();
  await add(20);
  await expect(clock).toHaveText(/0:2\d/);
  await expect(control.getByText("الساعة تعمل")).toBeVisible();
  await keyboard.press("Space");

  // Stopped at the time shown, with no remark from the backend on it.
  await expect(display.getByText("إيقاف مؤقت")).toBeVisible();
  await expect(
    control.getByText("تم: إيقاف الساعة.", { exact: true }),
  ).toBeVisible();
});

test("scoring_wholeBoutByMouse_endsWithTheWinnerOnTheDisplay", async ({
  browser,
  request,
  adminCredentials,
}) => {
  const { control, display } = await openBout(
    browser,
    request,
    adminCredentials,
  );
  const aka = half(control, "AKA");
  const button = (name: string | RegExp) =>
    control.getByRole("button", { name });

  await button("بدء").click();
  await aka.getByRole("button", { name: /^Senshu/ }).click();
  await aka.getByRole("button", { name: /^Ippon/ }).click();
  await expect(aka.getByRole("status")).toHaveText("3");
  await aka.getByRole("button", { name: /^Waza-ari/ }).click();
  await expect(aka.getByRole("status")).toHaveText("5");
  await aka.getByRole("button", { name: /^Yuko/ }).click();
  await expect(aka.getByRole("status")).toHaveText("6");
  await logEntry(control, "الأحمر، نقطة").click();
  await expect(aka.getByRole("status")).toHaveText("5");
  await aka.getByRole("button", { name: /^Ippon/ }).click();
  await expect(
    onDisplay(display, "AKA").getByText("8", { exact: true }),
  ).toBeVisible();
  await half(control, "AO").getByRole("button", { name: /^Chui/ }).click();
  // The lead is told while the clock runs, which stops only when it is stopped.
  await expect(control.getByText(/الأحمر متقدم بفارق 8 نقاط/)).toBeVisible();
  await button("إيقاف").click();
  await expect(control.getByText("يفوز الأحمر", { exact: true })).toBeVisible();
  await expect(
    control.getByText("بفارق النقاط", { exact: true }).first(),
  ).toBeVisible();

  await button("إنهاء المباراة").last().click();
  await button("إنهاء وإعلان النتيجة").click();

  await expect(onDisplay(display, "AKA").getByText("الفائز")).toBeVisible();
  await button("مباراة أخرى").click();
  await expect(
    control.getByRole("heading", { name: "اختيار المباراة" }),
  ).toBeVisible();
});

test("scoring_wrongWinner_isReopenedCorrectedAndEndedAgain", async ({
  browser,
  request,
  adminCredentials,
}) => {
  test.slow();
  const { control, display } = await openBout(
    browser,
    request,
    adminCredentials,
  );
  const { keyboard } = control;
  const button = (name: string) =>
    control.getByRole("button", { name, exact: true });
  const winner = (side: "AKA" | "AO") =>
    onDisplay(display, side).getByText("الفائز");
  const end = async (side: "AKA" | "AO", reason: string) => {
    await button("إنهاء المباراة").last().click();
    await control.getByRole("radio", { name: new RegExp(side) }).click();
    await control.getByLabel("السبب").selectOption({ label: reason });
    await button("إنهاء وإعلان النتيجة").click();
  };
  await keyboard.press("Space");
  await keyboard.press("KeyJ");
  await keyboard.press("Space");
  await expect(control.getByText("الساعة متوقفة")).toBeVisible();
  // The score's banner is still up when the bout ends.
  const plays = await recordPlays(display);
  await keyboard.press("KeyJ");
  await expect.poll(plays.take).toContainEqual(expect.stringMatching(/Yuko/));
  await end("AO", "قرار الحكام");
  await expect(winner("AO")).toBeVisible();
  await expect.poll(plays.take).toContain("الفائز");

  await button("إعادة فتح المباراة…").click();
  await control.getByLabel("سبب إعادة الفتح").fill("فائز خاطئ");
  await button("إعادة فتح المباراة").click();

  await expect(winner("AO")).toHaveCount(0);
  await expect(display.getByText("انتهى الوقت")).toBeVisible();
  await expect(control.getByText(/0:00.*يلزم ضبط الوقت أولًا/)).toBeVisible();

  // Neither the winner nor the score before it plays again.
  await plays.settled();
  expect(await plays.take()).toEqual([]);

  // The ending took the time left: once it is set, the bout goes on as before.
  await button("ضبط الوقت").click();
  await control.getByLabel("الدقائق").fill("1");
  await keyboard.press("Enter");
  await expect(display.getByRole("timer")).toHaveText("1:00");
  await keyboard.press("Space");
  await expect(control.getByText("الساعة تعمل")).toBeVisible();
  await keyboard.press("KeyK");
  await keyboard.press("Control+KeyZ");
  await keyboard.press("KeyL");
  await keyboard.press("Space");
  await expect(control.getByText("الساعة متوقفة")).toBeVisible();
  await expect(
    onDisplay(display, "AKA").getByText("5", { exact: true }),
  ).toBeVisible();
  await end("AKA", "بالنقاط");

  await expect(winner("AKA")).toBeVisible();
  await expect(winner("AO")).toHaveCount(0);
  await plays.settled();
  expect((await plays.take()).filter((play) => play === "الفائز")).toEqual([
    "الفائز",
  ]);
});

test("scoring_refusedAndChangedAndLost_eachSayWhatWasNotRecorded", async ({
  browser,
  request,
  adminCredentials,
}) => {
  test.slow();
  const { control, context, gameId } = await openBout(
    browser,
    request,
    adminCredentials,
  );
  const { keyboard } = control;
  const aka = half(control, "AKA");
  const button = (name: string | RegExp) =>
    control.getByRole("button", { name });
  const game = `${games}/${gameId}`;
  const score = (id: string) =>
    postAsAdmin(request, adminCredentials, `${game}/scores`, {
      id,
      side: "AKA",
      level: "YUKO",
      source: "JUDGES",
    });

  // Refused: this withdrawal cannot go while the other side holds Senshu since.
  await keyboard.press("KeyP");
  await keyboard.press("KeyP");
  await expect(
    logEntry(control, "الأحمر، سحب أفضلية النقطة الأولى"),
  ).toBeVisible();
  await keyboard.press("KeyQ");
  await expect(
    logEntry(control, "الأزرق، منح أفضلية النقطة الأولى"),
  ).toBeVisible();
  await logEntry(control, "الأحمر، سحب أفضلية النقطة الأولى").click();
  await expect(control.getByText(/لم يقبل النظام ما يلي/)).toBeVisible();
  await button("إخفاء").click();

  // Changed: someone else recorded a score while the question was open.
  await button("إنهاء المباراة").last().click();
  await control.getByRole("radio", { name: /AO/ }).click();
  await control.getByLabel("السبب").selectOption({ label: "انسحاب الأحمر" });
  await score("from-elsewhere");
  await button("إنهاء وإعلان النتيجة").click();
  await expect(control.getByText(/تغيّرت المباراة قبل ذلك/)).toBeVisible();
  await expect(aka.getByRole("status")).toHaveText("1");
  await button("إخفاء").click();

  // Lost: nothing is said to be recorded, and once it is back the desk says what was not.
  await context.setOffline(true);
  await keyboard.press("KeyL");
  await keyboard.press("KeyK");
  await expect(control.getByText(/لم يصل رد من النظام بعد/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(control.getByText(/لم يُسجَّل: الأحمر، نقطتان\./)).toBeVisible();
  await expect(aka.getByRole("status")).toHaveText("1");
  await context.setOffline(false);
  await expect(
    control.getByText(/لم يُسجَّل: الأحمر، ثلاث نقاط والأحمر، نقطتان/),
  ).toBeVisible({ timeout: 40_000 });
  await button("إخفاء").click();
  await keyboard.press("KeyL");
  await expect(aka.getByRole("status")).toHaveText("4");
});

test("scoring_abandonedBout_isVoidedOnTheDisplayToo", async ({
  browser,
  request,
  adminCredentials,
}) => {
  const { control, display } = await openBout(
    browser,
    request,
    adminCredentials,
  );
  const button = (name: string) =>
    control.getByRole("button", { name, exact: true });
  await button("بدء").click();
  await button("إيقاف").click();
  await expect(control.getByText("الساعة متوقفة")).toBeVisible();

  await button("إنهاء المباراة").last().click();
  await button("إلغاء المباراة…").click();
  await control.getByLabel("سبب الإلغاء").fill("تجربة");
  await button("إلغاء المباراة").click();

  await expect(display.getByText("أُلغيت المباراة")).toBeVisible();
  await expect(button("بدء")).toHaveAttribute("aria-disabled", "true");
});

/** Answers each write late, by up to 3 s, while the stream of changes is as quick as ever. */
async function slowAnswers(
  context: BrowserContext,
  delaysMs: readonly number[],
) {
  let next = 0;
  await context.route(`**${games}/*/*`, async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    const delayMs = delaysMs[next % delaysMs.length] ?? 0;
    next += 1;
    const response = await route.fetch();
    await new Promise((resolve) => {
      setTimeout(resolve, delayMs);
    });
    await route.fulfill({ response });
  });
}

test("scoring_answersComeLate_spaceStillStopsTheClockEachTime", async ({
  browser,
  request,
  adminCredentials,
}) => {
  test.slow();
  const { context, control, display } = await openBout(
    browser,
    request,
    adminCredentials,
  );
  const { keyboard } = control;
  await slowAnswers(context, [3000, 200, 1500, 2900]);

  for (let round = 0; round < 4; round += 1) {
    await keyboard.press("Space");
    // The stream says it runs long before the answer does.
    await expect(control.getByText("الساعة تعمل")).toBeVisible();
    await keyboard.press("Space");
    await expect(control.getByText("الساعة متوقفة")).toBeVisible();
    await expect(display.getByText("إيقاف مؤقت")).toBeVisible();
    await expect(
      control.getByRole("button", { name: "بدء", exact: true }),
    ).toBeVisible();
  }
});

test("scoring_backendStoppedWithTheClockRunning_putsTheTimeBeforeTheStart", async ({
  browser,
  request,
  adminCredentials,
  backendControlUrl,
}) => {
  test.skip(backendControlUrl === "", "The backend is not the suite's to stop");
  test.setTimeout(180_000);
  const { control, display } = await openBout(
    browser,
    request,
    adminCredentials,
    { durationMs: 180_000 },
  );
  const { keyboard } = control;
  const button = (name: string) =>
    control.getByRole("button", { name, exact: true });
  const clock = display.getByRole("timer");
  const tell = async (order: "stop" | "start") => {
    expect((await request.post(`${backendControlUrl}/${order}`)).ok()).toBe(
      true,
    );
  };
  await keyboard.press("Space");
  await expect(clock).toHaveText("2:57");

  await tell("stop");
  try {
    await keyboard.press("Space");
    await expect(control.getByText(/لم يصل رد من النظام بعد/)).toBeVisible({
      timeout: 15_000,
    });
  } finally {
    await tell("start");
    await expect
      .poll(
        async () =>
          request.get("/actuator/health/readiness").then(
            (response) => response.status(),
            () => 0,
          ),
        { timeout: 90_000 },
      )
      .toBe(200);
  }

  // The clock is back at the start of the bout, the entry recorded last, and that is told first.
  const lostStop = /^توقف النظام أثناء المباراة.*لم يُسجَّل: إيقاف الساعة\.$/;
  await expect(control.getByText(lostStop)).toBeVisible({ timeout: 40_000 });
  await expect(clock).toHaveText("3:00");
  await expect(button("بدء")).toHaveAttribute("aria-disabled", "true");
  await keyboard.press("Space");
  await expect(control.getByText(/لم يتغير شيء: يلزم تأكيد/)).toBeVisible();
  await expect(control.getByText("الساعة متوقفة")).toBeVisible();

  await button("ضبط الوقت").click();
  await control.getByLabel("الدقائق").fill("2");
  await control.getByLabel("الثواني").fill("57");
  await keyboard.press("Enter");
  await expect(clock).toHaveText("2:57");
  await expect(control.getByText(/توقف النظام أثناء/)).toHaveCount(0);
  await expect(control.getByText("لم يُسجَّل: إيقاف الساعة.")).toBeVisible();

  await keyboard.press("Space");
  await expect(control.getByText("الساعة تعمل")).toBeVisible();
  await keyboard.press("Space");
  await expect(control.getByText("الساعة متوقفة")).toBeVisible();
});
