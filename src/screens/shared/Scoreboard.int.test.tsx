import type { ComponentProps } from "react";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import "../../app/testing/appStyles.ts";
import { renderWithTranslations } from "../../app/testing/renderWithTranslations.tsx";
import type { Game } from "../../business/game.ts";
import { aGame, aResult, aSide } from "../../business/gameFixture.ts";
import {
  unloadedGame,
  type Connection,
  type LiveGame,
} from "../../business/liveGame.ts";
import { defaultSettings, type Settings } from "../../business/settings.ts";
import { createStore } from "../../data/store.ts";
import { Scoreboard } from "./Scoreboard.tsx";

// The real board with the real theme, in stage px unless a test sets another window.

type Shown = {
  readonly game?: Partial<Game>;
  readonly remainingMs?: number;
  readonly connection?: Connection;
  readonly settings?: Partial<Settings>;
};

function followed({
  game = {},
  remainingMs = 90_000,
  connection = "live",
}: Shown) {
  const live: LiveGame = {
    ...unloadedGame,
    connection,
    held: {
      game: aGame({ mainClock: { isRunning: true, remainingMs }, ...game }),
      receivedAtMs: 0,
    },
  };
  return {
    game: createStore(live),
    mainClock: createStore({
      remainingMs,
      isRunning: true,
      isTimeUp: remainingMs === 0,
    }),
  };
}

async function show(
  shown: Shown | undefined,
  { width, height } = { width: 1920, height: 1080 },
) {
  await page.viewport(width, height);
  const board: ComponentProps<typeof Scoreboard> = {
    followed: shown && followed(shown),
    settings: { ...defaultSettings, ...shown?.settings },
  };
  const rendered = await renderWithTranslations(
    <div style={{ position: "fixed", inset: 0 }}>
      <Scoreboard {...board} />
    </div>,
  );
  await document.fonts.ready;
  const { screen } = rendered;
  return {
    ...rendered,
    aka: screen.getByRole("region", { name: "AKA" }),
    ao: screen.getByRole("region", { name: "AO" }),
    clock: screen.getByRole("timer"),
  };
}

function named(name: string) {
  return aSide({ athlete: { id: "athlete-1", name } });
}

function box(locator: { readonly element: () => Element }) {
  return locator.element().getBoundingClientRect();
}

function color(locator: { readonly element: () => Element }) {
  return getComputedStyle(locator.element()).color;
}

const amber = "rgb(255, 184, 28)";

test("scoreboard_game_showsEachSidesNameScoreSenshuAndPenalties", async () => {
  const { aka, ao, clock } = await show({
    game: {
      chuiLimit: 2,
      aka: {
        ...named("عبد الرحمن"),
        total: 12,
        hasSenshu: true,
        chuiCount: 1,
      },
      ao: { ...named("Sam Lee"), total: 3 },
    },
  });

  await expect.element(clock).toHaveTextContent("1:30");
  await expect.element(aka.getByText("عبد الرحمن")).toBeVisible();
  await expect.element(aka.getByText("12", { exact: true })).toBeVisible();
  await expect.element(aka.getByText("Senshu")).toBeVisible();
  await expect.element(ao.getByText("Sam Lee")).toBeVisible();
  await expect.element(ao.getByText("3", { exact: true })).toBeVisible();
  await expect.element(ao.getByText("Senshu")).not.toBeInTheDocument();
  const steps = aka.getByRole("listitem").elements();
  expect(
    steps.map((step) => [step.textContent, step.getAttribute("data-given")]),
  ).toEqual([
    ["C1", "true"],
    ["C2", "false"],
    ["HC", "false"],
    ["H", "false"],
  ]);
});

test("scoreboard_athleteWithoutAName_showsTheSidesLabelAlone", async () => {
  const { aka } = await show({ game: { aka: aSide({ athlete: undefined }) } });

  await expect.element(aka.getByText("الأحمر")).toBeVisible();
  expect(aka.getByRole("paragraph").elements()).toHaveLength(0);
});

test("scoreboard_clock_turnsAmberAtTheNearEndSetting", async () => {
  const settings = { nearEndMs: 30_000 };
  const before = await show({ remainingMs: 30_001, settings });
  expect(color(before.clock)).toBe("rgb(255, 255, 255)");
  await before.screen.unmount();

  const at = await show({ remainingMs: 30_000, settings });

  expect(color(at.clock)).toBe(amber);
});

test("scoreboard_leftSideSetting_swapsTheHalves", async () => {
  const byDefault = await show({});
  expect(box(byDefault.ao).left).toBe(0);
  expect(box(byDefault.aka).left).toBe(960);
  await byDefault.screen.unmount();

  const swapped = await show({ settings: { leftSide: "AKA" } });

  expect(box(swapped.aka).left).toBe(0);
  expect(box(swapped.ao).left).toBe(960);
});

test("scoreboard_easternArabicDigits_keepTheMinutesOnTheLeft", async () => {
  const { aka, clock } = await show({
    remainingMs: 72_000,
    game: { aka: aSide({ total: 10 }) },
    settings: { digits: "easternArabic" },
  });

  await expect.element(clock).toHaveTextContent("١:١٢");
  await expect.element(aka.getByText("١٠")).toBeVisible();
  expect(box(clock.getByText("١", { exact: true })).right).toBeLessThan(
    box(clock.getByText("١٢")).left,
  );
});

test("scoreboard_languageChange_translatesAndKeepsTheSides", async () => {
  const { aka, ao, screen, translations } = await show({
    game: {
      mainClock: { isRunning: false, remainingMs: 90_000 },
      ao: named("محمد"),
    },
  });
  await expect.element(ao.getByText("الأزرق")).toBeVisible();
  await expect.element(screen.getByText("إيقاف مؤقت")).toBeVisible();
  const nameInArabic = box(ao.getByText("محمد"));

  await translations.changeLanguage("en");

  await expect.element(ao.getByText("Blue")).toBeVisible();
  await expect.element(screen.getByText("Paused")).toBeVisible();
  expect(box(ao).left).toBe(0);
  expect(box(aka).left).toBe(960);
  expect(box(ao.getByText("محمد"))).toEqual(nameInArabic);
});

test("scoreboard_valuesChange_nothingElseMoves", async () => {
  const quiet = await show({
    game: { aka: named("محمد"), ao: named("محمد") },
  });
  const positions = ({ aka, ao, clock }: typeof quiet) =>
    [
      clock,
      aka.getByText("محمد"),
      ao.getByText("محمد"),
      aka.getByRole("list"),
      ao.getByRole("list"),
    ].map((part) => {
      const { x, y, width, height } = box(part);
      return [x, y, width, height].map(Math.round);
    });
  const before = positions(quiet);
  await quiet.screen.unmount();

  const busy = await show({
    connection: "interrupted",
    remainingMs: 0,
    game: {
      status: "APPROVED",
      result: aResult({ reason: "SENSHU" }),
      aka: { ...named("محمد"), total: 28, hasSenshu: true, chuiCount: 3 },
      ao: { ...named("محمد"), total: 28, hansokuCount: 1 },
    },
  });

  expect(positions(busy)).toEqual(before);
});

test("scoreboard_longNames_shrinkToFitAndNeverBelowTheSmallestSize", async () => {
  const fits = "أحمد محمد علي منصور";
  const tooLong = "عبد الرحمن محمد عبد اللطيف نور الدين الشهابي الحسيني";
  const { aka, ao } = await show({
    game: { aka: named(fits), ao: named(tooLong) },
  });
  const size = (side: typeof aka, name: string) =>
    parseFloat(getComputedStyle(side.getByText(name).element()).fontSize);

  await expect.poll(() => size(aka, fits)).toBeLessThan(110);
  expect(size(aka, fits)).toBeGreaterThan(64);
  const line = document.createRange();
  line.selectNodeContents(aka.getByText(fits).element());
  expect(line.getBoundingClientRect().width).toBeLessThanOrEqual(864);
  expect(size(ao, tooLong)).toBe(64);
  expect(box(ao.getByText(tooLong)).width).toBeLessThanOrEqual(864);
});

test("scoreboard_winner_isNamedWithTheReasonAndTheLoserDims", async () => {
  const { aka, ao, screen, clock } = await show({
    remainingMs: 5000,
    game: {
      status: "APPROVED",
      result: aResult({ winner: "AO", reason: "HANSOKU" }),
    },
  });

  await expect.element(ao.getByText("الفائز")).toBeVisible();
  await expect.element(aka.getByText("الفائز")).not.toBeInTheDocument();
  await expect.element(screen.getByText("Hansoku")).toBeVisible();
  await expect.element(screen.getByText("استبعاد")).toBeVisible();
  expect(color(aka)).toBe("rgb(189, 189, 189)");
  expect(color(ao)).toBe("rgb(255, 255, 255)");
  // The bout is over, so its clock no longer warns.
  expect(color(clock)).toBe("rgb(255, 255, 255)");
});

test.each(["POINTS", "SENSHU", "HANTEI", "DOUBLE_DISQUALIFICATION"] as const)(
  "scoreboard_bothDisqualified_isSaidWhateverTheReason_%s",
  async (reason) => {
    const { screen } = await show({
      game: {
        status: "APPROVED",
        result: aResult({ reason, isBothDisqualified: true }),
      },
    });

    await expect.element(screen.getByText("استبعاد الطرفين")).toBeVisible();
  },
);

test("scoreboard_everyReasonInBothLanguages_fitsTheClocksBlock", async () => {
  const reasons = [
    "LEAD",
    "POINTS",
    "SENSHU",
    "IPPON",
    "WAZA_ARI",
    "HANTEI",
    "HIKIWAKE",
    "HANSOKU",
    "SHIKKAKU",
    "KIKEN",
    "DOUBLE_DISQUALIFICATION",
  ] as const;
  for (const reason of reasons) {
    const { screen, translations } = await show({
      game: { status: "APPROVED", result: aResult({ reason }) },
    });
    for (const language of ["ar", "en"]) {
      await translations.changeLanguage(language);
      const terms = screen.getByRole("paragraph").getByText(/./).elements();
      expect(terms.length, reason).toBeGreaterThan(0);
      terms.forEach((term) => {
        expect(
          term.getBoundingClientRect().width,
          `${reason} ${language}`,
        ).toBeLessThanOrEqual(784);
      });
    }
    await screen.unmount();
  }
});

test("scoreboard_connectionLost_saysSoOnlyOnceItLasts", async () => {
  const { screen } = await show({ connection: "interrupted" });
  const words = screen.getByText("انقطع الاتصال");
  const delay = words.element().closest("p")?.getAnimations()[0];
  if (delay === undefined) {
    throw new Error("The notice has no delay");
  }

  // Longer than the 20 s a stream that only reopened can read as lost.
  delay.currentTime = 21_000;
  await expect.element(words).not.toBeVisible();
  delay.finish();

  await expect.element(words).toBeVisible();
});

test.each([
  { name: "noGameChosen", shown: undefined },
  { name: "gameGone", shown: { connection: "notFound" } as const },
])("scoreboard_$name_isIdleWithoutDigits", async ({ shown }) => {
  const { aka, ao, clock, screen } = await show(shown);

  await expect.element(aka.getByText("الأحمر")).toBeVisible();
  await expect.element(ao.getByText("الأزرق")).toBeVisible();
  await expect.element(clock).not.toBeInTheDocument();
  expect(screen.container.textContent).not.toMatch(/\d/);
});

test.each([
  { width: 1280, height: 720 },
  { width: 3840, height: 2160 },
])("stage_$width_x_$height_scalesAsOne", async (size) => {
  const scale = size.width / 1920;
  const { aka, clock } = await show({}, size);
  const half = box(aka);
  const digits = box(clock);

  expect(half.left).toBeCloseTo(960 * scale, 0);
  expect(half.top).toBeCloseTo(0, 0);
  expect(half.width).toBeCloseTo(960 * scale, 0);
  expect(half.height).toBeCloseTo(1080 * scale, 0);
  expect(digits.left + digits.width / 2).toBeCloseTo(size.width / 2, 0);
});

test("stage_windowOfAnotherShape_fitsWholeInTheMiddle", async () => {
  const { aka, ao } = await show({}, { width: 960, height: 1080 });

  expect(box(ao).left).toBeCloseTo(0, 0);
  expect(box(aka).right).toBeCloseTo(960, 0);
  expect(box(ao).top).toBeCloseTo(270, 0);
  expect(box(ao).height).toBeCloseTo(540, 0);
});
