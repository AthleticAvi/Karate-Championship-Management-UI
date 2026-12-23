import { domAnimation, LazyMotion } from "motion/react";
import { afterEach, expect, onTestFinished, test } from "vitest";
import { cdp, page } from "vitest/browser";
import "../../app/testing/appStyles.ts";
import { renderWithTranslations } from "../../app/testing/renderWithTranslations.tsx";
import type { Game, GameAction, SideName } from "../../business/game.ts";
import {
  aGame,
  aPenaltyEntry,
  aResult,
  aScoreEntry,
  aSide,
} from "../../business/gameFixture.ts";
import { defaultSettings, type Theme } from "../../business/settings.ts";
import { createCueStore } from "../../data/cueStore.ts";
import { createLiveGameStore } from "../../data/liveGameStore.ts";
import { createStore } from "../../data/store.ts";
import { Scoreboard } from "../shared/Scoreboard.tsx";
import { DisplayWindow } from "./DisplayWindow.tsx";

// The display with the real theme and the real animations, at the stage's own size. A change is
// told as the stream tells it; the banner's time is shorter than the theme's, to wait less. No
// StrictMode: its second mount in development starts an animation the built page never would.

const cueTiming = { bannerMs: 1200, bannerMinMs: 700 };

type Loaded = {
  readonly game?: Partial<Game>;
  readonly leftSide?: SideName;
  readonly remainingMs?: number;
  readonly displayTheme?: Theme;
};

async function open({
  game = {},
  leftSide = "AO",
  remainingMs = 90_000,
  displayTheme = defaultSettings.displayTheme,
}: Loaded = {}) {
  await page.viewport(1920, 1080);
  const live = createLiveGameStore();
  const clockAt = (ms: number) => ({
    remainingMs: ms,
    isRunning: ms > 0,
    isTimeUp: ms === 0,
  });
  const mainClock = createStore(clockAt(remainingMs));
  const cues = createCueStore(
    live,
    {
      nowMs: () => performance.now(),
      schedule: (task, delayMs) => {
        const timer = setTimeout(task, delayMs);
        return () => {
          clearTimeout(timer);
        };
      },
    },
    cueTiming,
  );
  onTestFinished(cues.close);
  live.dispatch({
    kind: "loaded",
    game: aGame({
      mainClock: { isRunning: true, remainingMs },
      aka: aSide({ athlete: { id: "1", name: "خالد منصور" }, total: 3 }),
      ao: aSide({ athlete: { id: "2", name: "Sam Lee" }, total: 12 }),
      ...game,
    }),
    receivedAtMs: 0,
  });
  const settings = { ...defaultSettings, leftSide, displayTheme };
  const followed = { game: live, mainClock };
  const { screen, translations } = await renderWithTranslations(
    <LazyMotion features={domAnimation} strict>
      <DisplayWindow
        displayedGame={createStore({ ...followed, cues })}
        settings={settings}
      />
      {/* The control window's thumbnail of the same game, off the edge of this page. */}
      <div
        data-testid="thumbnail"
        style={{ position: "fixed", inset: "1100px auto auto 0" }}
      >
        <div style={{ inlineSize: "320px", blockSize: "180px" }}>
          <Scoreboard followed={followed} settings={settings} />
        </div>
      </div>
    </LazyMotion>,
  );
  await document.fonts.ready;
  const board = screen.getByRole("main");
  return {
    screen,
    translations,
    board,
    thumbnail: screen.getByTestId("thumbnail"),
    aka: board.getByRole("region", { name: "AKA" }),
    ao: board.getByRole("region", { name: "AO" }),
    clock: board.getByRole("timer"),
    setClock: (ms: number) => {
      mainClock.set(clockAt(ms));
    },
    change: (
      action: GameAction | undefined,
      fields: (held: Game) => Partial<Game>,
    ) => {
      const held = live.getSnapshot().held?.game ?? aGame();
      live.dispatch({
        kind: "changed",
        change: {
          game: { ...held, ...fields(held), version: held.version + 1 },
          action,
        },
        receivedAtMs: performance.now(),
      });
    },
  };
}

type Opened = Awaited<ReturnType<typeof open>>;
type Level = Game["aka"]["scores"][number]["level"];
type PenaltyLevel = Game["aka"]["penalties"][number]["level"];

const keys = { AKA: "aka", AO: "ao" } as const;

function score(shown: Opened, side: SideName, level: Level, entryId = "s1") {
  shown.change({ kind: "SCORE", entryId }, (held) => {
    const before = held[keys[side]];
    return {
      [keys[side]]: {
        ...before,
        total: before.total + 1,
        scores: [...before.scores, { ...aScoreEntry(1), entryId, level }],
      },
    };
  });
}

function penalize(shown: Opened, side: SideName, level: PenaltyLevel) {
  const entryId = "p1";
  shown.change({ kind: "PENALTY", entryId }, (held) => ({
    [keys[side]]: {
      ...held[keys[side]],
      penalties: [{ ...aPenaltyEntry(1), entryId, level }],
    },
  }));
}

function setSenshu(shown: Opened, hasSenshu: boolean) {
  shown.change(
    { kind: "SENSHU_RECORD", entryId: `senshu-${String(hasSenshu)}` },
    (held) => ({ aka: { ...held.aka, hasSenshu } }),
  );
}

function runClock(shown: Opened, isRunning: boolean) {
  const entryId = isRunning ? "hajime" : "yame";
  shown.change({ kind: "CLOCK_ACTION", entryId }, (held) => ({
    mainClock: { ...held.mainClock, isRunning },
    clockActions: isRunning
      ? [{ entryId, timer: "MAIN", action: "START" }]
      : [
          { entryId: "started", timer: "MAIN", action: "START" },
          { entryId, timer: "MAIN", action: "PAUSE" },
        ],
  }));
}

function approve(shown: Opened, result = aResult({ winner: "AO" })) {
  shown.change({ kind: "STATUS_CHANGE", entryId: "a1" }, () => ({
    status: "APPROVED",
    result,
    statusChanges: [{ entryId: "a1", kind: "APPROVE" }],
  }));
}

/** The banners on the board, the one that leaves included. */
function banners({ board }: Opened) {
  const row = board.element().querySelector('[class*="slot"]');
  return [...(row?.children ?? [])];
}

function announced(shown: Opened) {
  return banners(shown).map((banner) => banner.textContent);
}

/** What moves on a part of the page now, but the notice of a lost connection. */
function moving(part: { readonly element: () => Element }) {
  return part
    .element()
    .getAnimations({ subtree: true })
    .filter(({ playState }) => playState !== "finished");
}

async function settled({ board }: Opened) {
  await expect.poll(() => moving(board), { timeout: 4000 }).toHaveLength(0);
}

function box(part: Element) {
  return part.getBoundingClientRect();
}

function overlap(one: DOMRect, other: DOMRect) {
  return (
    one.left < other.right &&
    other.left < one.right &&
    one.top < other.bottom &&
    other.top < one.bottom
  );
}

// Typed here: the provider's own types bring Node's globals into the app's.
const session = cdp() as unknown as {
  readonly send: (method: string, params: object) => Promise<unknown>;
};

async function reduceMotion(value: "reduce" | "no-preference") {
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value }],
  });
  // Motion hears of it with the page's next frame.
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
}

afterEach(async () => {
  await reduceMotion("no-preference");
});

const events = [
  [
    "Yuko",
    "نقطة",
    (shown: Opened) => {
      score(shown, "AKA", "YUKO");
    },
  ],
  [
    "Waza-ari",
    "نقطتان",
    (shown: Opened) => {
      score(shown, "AO", "WAZA_ARI");
    },
  ],
  [
    "Ippon",
    "ثلاث نقاط",
    (shown: Opened) => {
      score(shown, "AKA", "IPPON");
    },
  ],
  [
    "Chui",
    "إنذار",
    (shown: Opened) => {
      penalize(shown, "AO", "CHUI");
    },
  ],
  [
    "Hansoku Chui",
    "إنذار أخير",
    (shown: Opened) => {
      penalize(shown, "AKA", "HANSOKU_CHUI");
    },
  ],
  [
    "Hansoku",
    "استبعاد",
    (shown: Opened) => {
      penalize(shown, "AO", "HANSOKU");
    },
  ],
  [
    "Shikkaku",
    "استبعاد",
    (shown: Opened) => {
      penalize(shown, "AKA", "SHIKKAKU");
    },
  ],
  [
    "Senshu",
    "أفضلية النقطة الأولى",
    (shown: Opened) => {
      setSenshu(shown, true);
    },
  ],
  [
    "Hajime",
    "بدء",
    (shown: Opened) => {
      runClock(shown, true);
    },
  ],
  [
    "Yame",
    "توقف",
    (shown: Opened) => {
      runClock(shown, false);
    },
  ],
] as const;

test.each(events)(
  "display_%s_isAnnouncedOnceClearOfTheClockAndTheScores",
  async (term, meaning, happen) => {
    const shown = await open();

    happen(shown);

    await expect.poll(() => announced(shown)).toEqual([`${term}${meaning}`]);
    await settled(shown);
    for (const language of ["ar", "en"]) {
      await shown.translations.changeLanguage(language);
      const [banner] = banners(shown);
      if (banner === undefined) {
        throw new Error("The banner is gone");
      }
      const scores = [shown.aka, shown.ao].map((side) =>
        side.element().querySelector('[class*="score"]'),
      );
      for (const part of [shown.clock.element(), ...scores]) {
        expect(overlap(box(banner), box(part as Element))).toBe(false);
      }
      // Whole, whatever the language: no word reaches past its banner.
      for (const word of banner.querySelectorAll("span")) {
        expect(box(word).left).toBeGreaterThanOrEqual(box(banner).left);
        expect(box(word).right).toBeLessThanOrEqual(box(banner).right);
      }
    }
    await expect.poll(() => announced(shown), { timeout: 4000 }).toEqual([]);
    expect(moving(shown.board)).toHaveLength(0);
  },
);

test("display_entryRepeated_isNotAnnouncedAgain", async () => {
  const shown = await open();
  score(shown, "AKA", "YUKO");
  await expect.poll(() => announced(shown)).toHaveLength(1);
  await expect.poll(() => announced(shown), { timeout: 4000 }).toEqual([]);

  shown.change({ kind: "SCORE", entryId: "s1" }, () => ({}));
  await new Promise(requestAnimationFrame);

  expect(announced(shown)).toEqual([]);
  expect(moving(shown.board)).toHaveLength(0);
});

test.each([
  { leftSide: "AO", side: "AO", from: "left" },
  { leftSide: "AO", side: "AKA", from: "right" },
  { leftSide: "AKA", side: "AKA", from: "left" },
] as const)(
  "display_score_comesInFromItsOwnEdge $side, $leftSide on the left, from the $from",
  async ({ leftSide, side, from }) => {
    const shown = await open({ leftSide });

    score(shown, side, "YUKO");

    await expect.poll(() => banners(shown)).toHaveLength(1);
    const [banner] = banners(shown);
    const [entrance] = banner?.getAnimations() ?? [];
    if (banner === undefined || entrance === undefined) {
      throw new Error("Nothing comes in");
    }
    entrance.pause();
    entrance.currentTime = 1;
    // Past its own edge of the stage at first, then up to the far end of the clock's block.
    expect(from === "left" ? box(banner).right : box(banner).left).toBeCloseTo(
      from === "left" ? 0 : 1920,
      -2,
    );
    entrance.finish();
    await settled(shown);
    expect(from === "left" ? box(banner).right : box(banner).left).toBeCloseTo(
      from === "left" ? 1352 : 568,
      0,
    );
  },
);

test("display_eventsCloseTogether_takeTurnsWhileTheBoardIsRightAtOnce", async () => {
  const shown = await open();

  runClock(shown, false);
  score(shown, "AKA", "WAZA_ARI");
  penalize(shown, "AO", "CHUI");

  // The state does not wait for its turn.
  await expect
    .element(shown.aka.getByText("4", { exact: true }))
    .toBeInTheDocument();
  const seen = new Set<string>();
  const order: string[] = [];
  await expect
    .poll(
      () => {
        for (const words of announced(shown)) {
          if (!seen.has(words)) {
            seen.add(words);
            order.push(words);
          }
        }
        return order;
      },
      { timeout: 4000, interval: 20 },
    )
    .toEqual(["Yameتوقف", "Waza-ariنقطتان", "Chuiإنذار"]);
});

test("display_scoreCancelled_changesTheTotalAndCelebratesNothing", async () => {
  const shown = await open();
  score(shown, "AKA", "IPPON");
  await expect.poll(() => announced(shown)).toHaveLength(1);

  shown.change({ kind: "AMENDMENT", entryId: "x1" }, ({ aka }) => ({
    aka: {
      ...aka,
      total: 3,
      scores: aka.scores.map((one) => ({ ...one, isCancelled: true })),
    },
  }));

  await expect
    .element(shown.aka.getByText("3", { exact: true }))
    .toBeInTheDocument();
  // Sooner than its time: it was still new.
  await expect.poll(() => announced(shown), { timeout: 700 }).toEqual([]);
  expect(shown.aka.element().querySelector('[data-new="true"]')).toBeNull();
});

test("display_openedInMidBout_replaysNothing", async () => {
  const shown = await open({
    remainingMs: 9000,
    game: {
      aka: aSide({
        total: 3,
        hasSenshu: true,
        chuiCount: 1,
        scores: [aScoreEntry(1, { entryId: "s0" })],
        penalties: [aPenaltyEntry(2, { entryId: "p0" })],
      }),
      entryIds: ["s0", "p0"],
    },
  });

  await expect.element(shown.aka.getByText("Senshu")).toBeVisible();
  expect(announced(shown)).toEqual([]);
  expect(moving(shown.board)).toHaveLength(0);
});

test("display_openedOnAFinishedBout_showsTheWinnerWithoutTheAnimation", async () => {
  const shown = await open({
    game: { status: "APPROVED", result: aResult({ winner: "AO" }) },
  });

  await expect.element(shown.ao.getByText("الفائز")).toBeVisible();
  expect(moving(shown.board)).toHaveLength(0);
});

test.each(["POINTS", "HANSOKU"] as const)(
  "display_winner_isAnimatedOnApproveOnly %s",
  async (reason) => {
    const result = aResult({ winner: "AO", reason });
    const shown = await open();
    shown.change({ kind: "RESULT", entryId: "r1" }, () => ({
      status: "DECIDED",
      result,
    }));
    await new Promise(requestAnimationFrame);
    expect(moving(shown.board)).toHaveLength(0);

    approve(shown, result);

    const word = shown.ao.getByText("الفائز");
    await expect.element(word).toBeInTheDocument();
    // The word comes in, then it beats with the name.
    await expect
      .poll(() => word.element().parentElement?.getAnimations().length)
      .toBe(1);
    await expect.poll(() => moving(shown.ao).length).toBeGreaterThan(0);
    expect(moving(shown.aka)).toHaveLength(0);
    expect(announced(shown)).toEqual([]);
    // Three beats of a second, each clear of the clock's block, then still.
    await expect.poll(() => moving(shown.board), { timeout: 5000 }).toEqual([]);
    await expect.element(word).toBeVisible();
  },
);

test("display_draw_beatsTheReason", async () => {
  const shown = await open();

  approve(
    shown,
    aResult({ outcome: "DRAW", winner: undefined, reason: "HIKIWAKE" }),
  );

  const reason = shown.board.getByRole("paragraph").getByText("Hikiwake");
  await expect.element(reason).toBeVisible();
  await expect
    .poll(() => reason.element().parentElement?.getAnimations().length)
    .toBe(1);
});

test.each([
  "عبد الرحمن محمد عبد اللطيف نور الدين الشهابي",
  "خالد منصور",
  "Christopher Alexander Montgomery-Fitzgerald",
])("display_winnersBeat_keepsTheNameAndTheWordInTheHalf %s", async (name) => {
  const both = aSide({ athlete: { id: "1", name } });
  for (const winner of ["AKA", "AO"] as const) {
    const shown = await open({ game: { aka: both, ao: both } });

    approve(shown, aResult({ winner }));

    const side = winner === "AKA" ? shown.aka : shown.ao;
    const words = side.getByText("الفائز");
    await expect.element(words).toBeInTheDocument();
    const group = side.getByRole("paragraph").element().parentElement;
    await expect.poll(() => group?.getAnimations().length).toBe(1);
    for (const animation of moving(side)) {
      animation.pause();
      // The top of the first beat: half a second in, and half of one second more.
      animation.currentTime = 1000;
    }
    const half = box(side.element());
    const beating = box(group as Element);
    expect(beating.width).toBeGreaterThan(864);
    expect(beating.left).toBeGreaterThanOrEqual(half.left);
    expect(beating.right).toBeLessThanOrEqual(half.right);
    expect(box(words.element()).bottom).toBeLessThanOrEqual(
      box(shown.clock.element()).top,
    );
    await shown.screen.unmount();
  }
});

test("display_jerseyAtItsLargest_growsOverNothing", async () => {
  // With letters that reach under their line, on both lines.
  const name = "عبد الرحمن محمد عبد اللطيف نور الدين الشهابي";
  const both = aSide({ athlete: { id: "1", name }, total: 28 });
  for (const winner of ["AKA", "AO"] as const) {
    const shown = await open({
      displayTheme: "jersey",
      game: { aka: { ...both, hasSenshu: true }, ao: both },
    });
    const side = winner === "AKA" ? shown.aka : shown.ao;
    const nameTop = box(side.getByRole("paragraph").element()).top;

    score(shown, winner, "YUKO");
    const total = side.getByText("29", { exact: true });
    await expect.element(total).toBeInTheDocument();
    for (const animation of total.element().getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
    expect(box(total.element()).height).toBeGreaterThan(400);
    // The outline shows 16 px outside the digits.
    expect(box(total.element()).bottom + 16).toBeLessThanOrEqual(nameTop);

    approve(shown, aResult({ winner }));
    const word = side.getByText("الفائز");
    await expect.element(word).toBeInTheDocument();
    const group = side.getByRole("paragraph").element().parentElement;
    await expect.poll(() => group?.getAnimations().length).toBe(1);
    for (const animation of moving(side)) {
      animation.pause();
      animation.currentTime = 1000;
    }
    const letters = { up: 0.8 * 84, down: 0.44 * 64 * 1.05 };
    const wordBox = box(word.element());
    const baseline = (wordBox.top + wordBox.bottom) / 2 + 0.34 * 84;
    // The badge's row ends at 206, the ladder starts at 932.
    expect(baseline - letters.up).toBeGreaterThanOrEqual(206);
    expect(box(group as Element).width).toBeGreaterThan(864);
    const lines = box(side.getByRole("paragraph").element());
    // The outline of the score ends at 750; the letters start 10 px down the first line.
    expect(lines.top + 10 * 1.05).toBeGreaterThanOrEqual(750);
    // Of its last line's 77 px the letters stand on the 60th.
    expect(lines.bottom - 17 * 1.05 + letters.down).toBeLessThanOrEqual(932);
    await shown.screen.unmount();
  }
});

test("display_senshu_growsInAndShrinksAway", async () => {
  const shown = await open();

  setSenshu(shown, true);
  const badge = shown.aka.getByText("Senshu");
  await expect.element(badge).toBeInTheDocument();
  await expect.poll(() => badge.element().getAnimations().length).toBe(1);
  await settled(shown);

  setSenshu(shown, false);

  await expect.poll(() => badge.element().getAnimations().length).toBe(2);
  await expect.element(badge).not.toBeInTheDocument();
});

test("display_senshuFoundOnRecord_leavesFromItsFullSize", async () => {
  const shown = await open({ game: { aka: aSide({ hasSenshu: true }) } });
  const badge = shown.aka.getByText("Senshu").element();
  const { width } = box(badge);

  setSenshu(shown, false);
  await expect.poll(() => badge.getAnimations().length).toBe(2);
  for (const animation of badge.getAnimations()) {
    animation.pause();
    animation.currentTime = 0;
  }

  expect(box(badge).width).toBeCloseTo(width, 0);
  expect(getComputedStyle(badge).opacity).toBe("1");
});

test("display_clock_beatsAsTheEndComesNearAndAsTimeIsUp", async () => {
  const shown = await open({ remainingMs: 15_001 });
  const beats = () =>
    shown.clock
      .element()
      .getAnimations()
      .map((animation) => animation.effect?.getComputedTiming().iterations);
  expect(beats()).toEqual([]);

  shown.setClock(15_000);
  await expect.poll(beats).toEqual([1]);
  shown.setClock(14_000);
  await expect.element(shown.clock).toHaveTextContent("0:14");
  expect(beats().length).toBeLessThanOrEqual(1);

  shown.setClock(0);

  await expect.poll(beats).toEqual([2]);
});

test("display_clockBackInAPhaseItDidNotRunInto_doesNotBeat", async () => {
  const shown = await open({ remainingMs: 1000, game: { status: "FIGHTING" } });
  shown.setClock(0);
  await expect.poll(() => moving(shown.clock)).toHaveLength(1);
  await settled(shown);

  // Approved, then reopened by the officials: the time was up already.
  approve(shown);
  await settled(shown);
  shown.change({ kind: "STATUS_CHANGE", entryId: "a2" }, () => ({
    status: "TIME_UP",
    result: undefined,
  }));
  await expect.element(shown.clock).toHaveAttribute("data-near-end", "true");

  expect(moving(shown.clock)).toHaveLength(0);
});

test("display_secondScoreCancelled_doesNotPlayTheFirstAgain", async () => {
  const shown = await open();
  score(shown, "AKA", "YUKO", "s1");
  score(shown, "AKA", "YUKO", "s2");
  await expect.element(shown.aka.getByText("5", { exact: true })).toBeVisible();

  shown.change({ kind: "AMENDMENT", entryId: "x1" }, ({ aka }) => ({
    aka: {
      ...aka,
      total: 4,
      scores: aka.scores.map((one) => ({
        ...one,
        isCancelled: one.entryId === "s2",
      })),
    },
  }));

  const total = shown.aka.getByText("4", { exact: true });
  await expect.element(total).toBeInTheDocument();
  expect(total.element().getAnimations()).toHaveLength(0);
});

test("display_boutReopened_leavesTheWinnerAndReplaysNothing", async () => {
  const shown = await open();
  score(shown, "AKA", "IPPON");
  runClock(shown, false);
  approve(shown);
  const word = shown.ao.getByText("الفائز");
  await expect.element(word).toBeInTheDocument();
  await expect.poll(() => moving(shown.ao).length).toBeGreaterThan(0);

  // In the middle of the winner's beat.
  shown.change({ kind: "STATUS_CHANGE", entryId: "o1" }, (held) => ({
    status: "FIGHTING",
    result: undefined,
    statusChanges: [...held.statusChanges, { entryId: "o1", kind: "REOPEN" }],
  }));

  await expect.element(word).not.toBeInTheDocument();
  await expect.poll(() => moving(shown.board)).toHaveLength(0);
  expect(announced(shown)).toEqual([]);
  expect(shown.ao.element()).toHaveAttribute("data-standing", "level");
  // Approved again, it is news again.
  shown.change({ kind: "STATUS_CHANGE", entryId: "a2" }, () => ({
    status: "APPROVED",
    result: aResult({ winner: "AO" }),
    statusChanges: [{ entryId: "a2", kind: "APPROVE" }],
  }));
  await expect.poll(() => moving(shown.ao).length).toBeGreaterThan(0);
});

test("display_foul_swingsFirstTheWayTheLanguageReads", async () => {
  const shown = await open();
  const firstSwing = () => {
    const ladder = shown.ao.element().querySelector('[data-new="true"]');
    const [shake] = ladder?.getAnimations() ?? [];
    if (ladder === null || shake === undefined) {
      throw new Error("Nothing shakes");
    }
    shake.pause();
    shake.currentTime = 100;
    return new DOMMatrix(getComputedStyle(ladder).transform).m41;
  };
  penalize(shown, "AO", "CHUI");
  await expect
    .poll(() => shown.ao.element().querySelector('[data-new="true"]'))
    .not.toBeNull();

  expect(firstSwing()).toBeGreaterThan(0);
  await shown.translations.changeLanguage("en");
  expect(firstSwing()).toBeLessThan(0);
});

test("display_reducedMotion_holdsTheColorAndMovesNothing", async () => {
  await reduceMotion("reduce");
  const shown = await open();

  score(shown, "AKA", "YUKO");
  penalize(shown, "AO", "CHUI");

  const total = shown.aka.getByText("4", { exact: true });
  await expect.element(total).toBeVisible();
  const colors = () => {
    const { color, backgroundColor } = getComputedStyle(total.element());
    return [color, backgroundColor];
  };
  const [red, white] = ["rgb(200, 16, 46)", "rgb(255, 255, 255)"];
  expect(colors()).toEqual([red, white]);
  const step = shown.ao.getByText("C1", { exact: true }).element();
  expect(getComputedStyle(step).color).toBe("rgb(0, 87, 184)");
  const moved = shown.board
    .element()
    .getAnimations({ subtree: true })
    .flatMap(({ effect }) => (effect as KeyframeEffect).getKeyframes())
    .filter((frame) => "transform" in frame);
  expect(moved).toEqual([]);
  // One second, then as it was; the banner stays its own time.
  await expect
    .poll(colors, { timeout: 2000 })
    .toEqual([white, "rgba(0, 0, 0, 0)"]);
});

test("display_reducedMotion_keepsTheBannerOverTheClocksBlock", async () => {
  await reduceMotion("reduce");
  const shown = await open();

  score(shown, "AKA", "IPPON");
  await expect.poll(() => banners(shown)).toHaveLength(1);
  await settled(shown);

  const [banner] = banners(shown);
  if (banner === undefined) {
    throw new Error("No banner");
  }
  // Its bottom edge, which lies over the top of the block.
  const { bottom } = box(banner);
  expect(bottom).toBeGreaterThan(box(shown.clock.element()).top - 40);
  const onTop = document.elementFromPoint(960, bottom - 4);
  expect(banner.contains(onTop)).toBe(true);
});

test("display_reducedMotion_announcesTheWinnerStill", async () => {
  await reduceMotion("reduce");
  const shown = await open();

  approve(shown);

  await expect.element(shown.ao.getByText("الفائز")).toBeVisible();
  expect(moving(shown.board)).toHaveLength(0);
});

test("display_thumbnailOfTheSameGame_showsItAllAndStaysStill", async () => {
  const shown = await open({ remainingMs: 15_001 });
  const { thumbnail } = shown;

  score(shown, "AKA", "YUKO");
  penalize(shown, "AO", "CHUI");
  setSenshu(shown, true);
  shown.setClock(14_000);
  await expect.poll(() => moving(shown.board).length).toBeGreaterThan(3);
  await expect.element(thumbnail.getByText("Senshu")).toBeInTheDocument();
  expect(moving(thumbnail)).toHaveLength(0);
  await expect.element(thumbnail.getByText("Yuko")).not.toBeInTheDocument();

  approve(shown);
  await expect.element(thumbnail.getByText("الفائز")).toBeInTheDocument();
  await expect.poll(() => moving(shown.ao).length).toBeGreaterThan(0);

  expect(moving(thumbnail)).toHaveLength(0);
});
