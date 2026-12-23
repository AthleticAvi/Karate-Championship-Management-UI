import { domAnimation, LazyMotion } from "motion/react";
import type { ComponentProps } from "react";
import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";
import "../../app/testing/appStyles.ts";
import { renderWithTranslations } from "../../app/testing/renderWithTranslations.tsx";
import { noCues, type Cue } from "../../business/cues.ts";
import type { Game } from "../../business/game.ts";
import { aGame, aResult, aSide } from "../../business/gameFixture.ts";
import {
  unloadedGame,
  type Connection,
  type LiveGame,
} from "../../business/liveGame.ts";
import {
  defaultSettings,
  digitStyles,
  themes,
  type Settings,
  type Theme,
} from "../../business/settings.ts";
import { createStore } from "../../data/store.ts";
import { Scoreboard } from "./Scoreboard.tsx";

// The real board with the real theme, in stage px unless a test sets another window.

type Shown = {
  readonly game?: Partial<Game>;
  readonly remainingMs?: number;
  readonly connection?: Connection;
  readonly settings?: Partial<Settings>;
  /** What the banner names. Without it the board stays still. */
  readonly banner?: Cue;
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
  /** Moves the board off the pixel grid, as a display scaling does. */
  shift = 0,
) {
  await page.viewport(width, height);
  const banner = shown?.banner;
  const board: ComponentProps<typeof Scoreboard> = {
    followed: shown && followed(shown),
    cues:
      banner && createStore({ ...noCues, banner: { cue: banner, sinceMs: 0 } }),
    settings: { ...defaultSettings, ...shown?.settings },
  };
  const rendered = await renderWithTranslations(
    <LazyMotion features={domAnimation} strict>
      <div
        style={{
          position: "fixed",
          inset: 0,
          transform: `translateX(${String(shift)}px)`,
        }}
      >
        <Scoreboard {...board} />
      </div>
    </LazyMotion>,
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

/** The clock's block, as the outer box its parts are in. */
function blockOf(clock: { readonly element: () => Element }) {
  const block = clock.element().parentElement?.parentElement;
  if (!block) {
    throw new Error("The clock is in no block");
  }
  return block;
}

// The rounding of the clock's block, in stage px.
const radius = 40;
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

test.each(themes)(
  "scoreboard_valuesChange_nothingElseMoves %s",
  async (displayTheme) => {
    const settings = { displayTheme };
    const quiet = await show({
      settings,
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
      settings,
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
  },
);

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
          // Clear of the rounded corners, on the last line too.
        ).toBeLessThanOrEqual(784 - 2 * radius);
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

/** The lines a name is laid out on, a third one and on hidden or not, in stage px. */
function linesOf(element: Element) {
  const text = document.createRange();
  text.selectNodeContents(element);
  const lines = new Map<number, { left: number; right: number }>();
  for (const { top, left, right } of text.getClientRects()) {
    const line = lines.get(Math.round(top)) ?? { left, right };
    lines.set(Math.round(top), {
      left: Math.min(line.left, left),
      right: Math.max(line.right, right),
    });
  }
  return [...lines.values()];
}

function fontSize(element: Element) {
  return getComputedStyle(element).fontSize;
}

/** How many lines each word of a name is on. */
function linesPerWord(element: Element) {
  const text = element.firstChild;
  const word = document.createRange();
  return [...(text?.textContent ?? "").matchAll(/[^ ]+/g)].map((match) => {
    word.setStart(text as Text, match.index);
    word.setEnd(text as Text, match.index + match[0].length);
    return new Set([...word.getClientRects()].map(({ top }) => Math.round(top)))
      .size;
  });
}

const shortNames = ["محمد علي", "Sam Lee"] as const;
/** The word winner beside a name on one line, and on two: stage px. */
const winnerSizes = {
  refined: ["100px", "70px"],
  signage: ["100px", "70px"],
  dark: ["110px", "64px"],
  light: ["110px", "64px"],
  mark: ["100px", "70px"],
  jersey: ["84px", "84px"],
  belt: ["100px", "64px"],
} as const satisfies Record<Theme, unknown>;
/** The clock's block: stage px. */
const blockWidths = {
  refined: 784,
  signage: 784,
  dark: 784,
  light: 784,
  mark: 784,
  jersey: 816,
  belt: 760,
} as const satisfies Record<Theme, number>;
/** What the letters of a name may reach down to, the event banner or the ladder: stage px. */
const underNames = {
  refined: 284,
  signage: 284,
  dark: 284,
  light: 284,
  mark: 284,
  // 12 px over the ladder.
  jersey: 920,
  belt: 262,
} as const satisfies Record<Theme, number>;
const longNames = [
  "عبد الرحمن محمد عبد اللطيف نور الدين الشهابي",
  "Abdelrahman Mohamed Abdellatif Elshahaby",
] as const;
const endlessNames = [
  `${longNames[0]} الحسيني عبد المنعم عبد الحميد السيد إبراهيم مصطفى`,
  `${longNames[1]} Elhusseiny Abdelmoneim Abdelhamid Elsayed Ibrahim`,
] as const;

// Light and dark show the audience the same.
const nameCases = (
  ["refined", "signage", "dark", "mark", "jersey", "belt"] as const
).flatMap((displayTheme) =>
  ["ar", "en"].flatMap((language) =>
    (["AKA", "AO"] as const).map((leftSide) => ({
      displayTheme,
      language,
      leftSide,
    })),
  ),
);

/** One name per half, then the halves' names the other way round. */
async function showNames(
  [first, second]: readonly [string, string],
  { displayTheme, language, leftSide }: (typeof nameCases)[number],
  game: Partial<Game> = {},
) {
  const shown = await show({
    settings: { displayTheme, leftSide },
    game: {
      aka: named(leftSide === "AKA" ? first : second),
      ao: named(leftSide === "AKA" ? second : first),
      ...game,
    },
  });
  await shown.translations.changeLanguage(language);
  const left = leftSide === "AKA" ? shown.aka : shown.ao;
  const right = leftSide === "AKA" ? shown.ao : shown.aka;
  return {
    ...shown,
    left,
    right,
    names: [left.getByText(first), right.getByText(second)] as const,
  };
}

test.each(nameCases)(
  "scoreboard_shortName_takesOneLineAtFullSize $displayTheme, $language, $leftSide on the left",
  async (shownAs) => {
    const { names, left, translations } = await showNames(shortNames, shownAs, {
      status: "APPROVED",
      result: aResult({ winner: shownAs.leftSide, reason: "HANSOKU" }),
    });
    const word = left.getByText(translations.t("terms.meaning.winner"));

    await expect.element(word).toBeVisible();
    expect(fontSize(word.element())).toBe(winnerSizes[shownAs.displayTheme][0]);
    for (const name of names) {
      // Shrink to fit keeps a pixel to spare, so a hair under the full size.
      await expect
        .poll(() => parseFloat(fontSize(name.element())))
        .toBeCloseTo(110, 0);
      expect(linesOf(name.element())).toHaveLength(1);
    }
  },
);

test.each(nameCases)(
  "scoreboard_longName_takesTwoLinesAtTheOuterEdge $displayTheme, $language, $leftSide on the left",
  async (shownAs) => {
    for (const pair of [longNames, [longNames[1], longNames[0]] as const]) {
      const { names, screen } = await showNames(pair, shownAs);

      for (const [place, name] of names.entries()) {
        const element = name.element();
        await expect.poll(() => linesOf(element)).toHaveLength(2);
        expect(fontSize(element)).toBe("64px");
        // Room under the second line for the letters that reach below it.
        expect(getComputedStyle(element).overflowClipMargin).toBe("24px");
        expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth);
        expect(new Set(linesPerWord(element))).toEqual(new Set([1]));
        for (const line of linesOf(element)) {
          // The half's padding, at the board's edge.
          expect(place === 0 ? line.left : 1920 - line.right).toBeCloseTo(
            48,
            0,
          );
        }
      }
      await screen.unmount();
    }
  },
);

test.each(nameCases)(
  "scoreboard_nameBeyondTwoLines_isCutAfterTheSecond $displayTheme, $language, $leftSide on the left",
  async (shownAs) => {
    const { names } = await showNames(endlessNames, shownAs);

    for (const name of names) {
      const element = name.element();
      await expect.poll(() => linesOf(element).length).toBeGreaterThan(2);
      expect(getComputedStyle(element).webkitLineClamp).toBe("2");
      // Two lines of 77 px show, and nothing of the third.
      expect(box(name).height).toBeCloseTo(154, 0);
      expect(getComputedStyle(element).overflowClipMargin).toBe("8px");
      // Both lines filled, not balanced with the ones that are cut.
      expect(getComputedStyle(element).textWrapStyle).toBe("auto");
    }
  },
);

test.each(nameCases)(
  "scoreboard_winnerWithATwoLineName_keepsBothClearOfTheClock $displayTheme, $language, $leftSide on the left",
  async (shownAs) => {
    for (const winner of ["AKA", "AO"] as const) {
      const shown = await showNames(longNames, shownAs, {
        status: "APPROVED",
        result: aResult({ winner, reason: "HANSOKU" }),
      });
      const side = winner === "AKA" ? shown.aka : shown.ao;
      const name = side === shown.left ? shown.names[0] : shown.names[1];
      const words = side.getByText(
        shownAs.language === "ar" ? "الفائز" : "Winner",
      );
      await expect.element(words).toBeVisible();
      // The row the word is in: its own letters reach past a line height under 1.
      const word = page.elementLocator(
        words.element().closest("div") as Element,
      );
      await expect.poll(() => linesOf(name.element())).toHaveLength(2);
      const block = blockOf(shown.clock).getBoundingClientRect();

      if (shownAs.displayTheme === "jersey") {
        // Over the score and beside the block; the name is at the other end of the half.
        expect(box(word).top).toBeGreaterThanOrEqual(204);
        expect(box(word).bottom).toBeLessThanOrEqual(block.bottom);
        expect(
          box(word).right <= block.left || box(word).left >= block.right,
        ).toBe(true);
        expect(box(name).bottom).toBeLessThanOrEqual(932);
        await shown.screen.unmount();
        continue;
      }
      expect(block.width).toBeCloseTo(blockWidths[shownAs.displayTheme], 0);
      expect(fontSize(word.element())).toBe(
        winnerSizes[shownAs.displayTheme][1],
      );
      if (shownAs.displayTheme !== "dark") {
        // Beside the label, at the half's inner edge.
        const label = side
          .getByText("AKA", { exact: true })
          .or(side.getByText("AO", { exact: true }));
        expect(box(word).top).toBeCloseTo(
          shownAs.displayTheme === "belt" ? 8 : 24,
          0,
        );
        expect(Math.abs(box(word).left - box(label).left)).toBeGreaterThan(300);
        expect(box(word).bottom).toBeLessThanOrEqual(box(name).top + 8.5);
      } else {
        expect(box(word).top).toBeGreaterThanOrEqual(box(name).bottom);
        expect(
          box(word).right <= block.left || box(word).left >= block.right,
        ).toBe(true);
      }
      // Clear of the row over the clock too, which a lost connection grows the block into.
      expect(box(name).bottom).toBeLessThanOrEqual(275.6 + 0.5);
      await shown.screen.unmount();
    }
  },
);

test.each(nameCases)(
  "scoreboard_out_isSaidOnTheSideItIsAndCoversNothing $displayTheme, $language, $leftSide on the left",
  async (shownAs) => {
    const cases = (
      [
        ["HANSOKU", "disqualified"],
        ["KIKEN", "withdrawn"],
      ] as const
    ).flatMap((out) =>
      [shortNames, longNames].map((pair) => [out, pair] as const),
    );
    for (const [[reason, key], pair] of cases) {
      const winner = shownAs.leftSide;
      const shown = await showNames(pair, shownAs, {
        status: "APPROVED",
        result: aResult({ winner, reason }),
        aka: {
          ...named(winner === "AKA" ? pair[0] : pair[1]),
          hasSenshu: true,
        },
        ao: { ...named(winner === "AKA" ? pair[1] : pair[0]), hasSenshu: true },
      });
      const text = shown.translations.t(`terms.meaning.${key}`);
      const word = shown.right.getByText(text, { exact: true });

      await expect.element(word).toBeVisible();
      await expect
        .element(shown.left.getByText(text, { exact: true }))
        .not.toBeInTheDocument();
      expect(fontSize(word.element())).toBe("64px");
      const lines = pair === longNames ? 2 : 1;
      await expect
        .poll(() => linesOf(shown.names[1].element()))
        .toHaveLength(lines);
      // The row it is in: its own letters reach past a line height under 1.
      const own = box(
        page.elementLocator(word.element().closest("div") as Element),
      );
      expect(linesOf(word.element())).toHaveLength(1);
      expect(own.left).toBeGreaterThan(960);
      expect(own.right).toBeLessThanOrEqual(1920 - 47.5);
      const side = shown.right;
      const others = {
        clock: blockOf(shown.clock).getBoundingClientRect(),
        label: box(side.getByText(/^(AKA|AO)$/)),
        meaning: box(
          side.getByText(
            shown.translations.t(
              winner === "AKA" ? "terms.meaning.ao" : "terms.meaning.aka",
            ),
            { exact: true },
          ),
        ),
        badge: box(side.getByText("Senshu", { exact: true })),
      };
      for (const [name, other] of Object.entries(others)) {
        const isClear =
          own.right <= other.left ||
          own.left >= other.right ||
          own.bottom <= other.top ||
          own.top >= other.bottom;
        expect(isClear, `${name}, ${reason}, ${String(lines)}`).toBe(true);
      }
      // Their rows overlap by the 12 px some themes lift the name: less than the room around the letters.
      const name = box(shown.names[1]);
      expect(
        own.bottom <= name.top + 12.5 || own.top >= name.bottom - 0.5,
        `name, ${reason}, ${String(lines)}`,
      ).toBe(true);
      await shown.screen.unmount();
    }
  },
);

test("scoreboard_bothDisqualified_isSaidOnBothButTheWinnerOfAMedalBout", async () => {
  const both = {
    outcome: "NO_RESULT",
    winner: undefined,
    reason: "DOUBLE_DISQUALIFICATION",
    isBothDisqualified: true,
  } as const;
  const none = await show({
    game: { status: "APPROVED", result: aResult(both) },
  });
  await expect.element(none.aka.getByText("مستبعَد")).toBeVisible();
  await expect.element(none.ao.getByText("مستبعَد")).toBeVisible();
  await none.screen.unmount();

  const medal = await show({
    game: {
      status: "APPROVED",
      result: aResult({
        winner: "AKA",
        reason: "POINTS",
        isBothDisqualified: true,
      }),
    },
  });
  await expect.element(medal.ao.getByText("مستبعَد")).toBeVisible();
  await expect.element(medal.aka.getByText("الفائز")).toBeVisible();
  await expect.element(medal.aka.getByText("مستبعَد")).not.toBeInTheDocument();
});

test.each(["-", "\u2010"])(
  "scoreboard_hyphenatedName_breaksBetweenWordsOnly %s",
  async (hyphen) => {
    const { aka } = await show({
      game: { aka: named(`Mohamed Aly Abdellatif${hyphen}Elshahaby`) },
    });
    const name = aka.getByRole("paragraph");

    await expect.poll(() => linesOf(name.element())).toHaveLength(2);
    expect(new Set(linesPerWord(name.element()))).toEqual(new Set([1]));
  },
);

test("scoreboard_oneWordTooLongForALine_keepsTheNamesHeight", async () => {
  const { aka } = await show({
    game: { aka: named("Abdelrahman-Abdelmoneim-Abdellatif-Elshahaby") },
  });
  const name = aka.getByRole("paragraph");

  await expect.poll(() => fontSize(name.element())).toBe("64px");
  expect(linesOf(name.element())).toHaveLength(1);
  expect(box(name).height).toBeCloseTo(154, 0);
});

test("scoreboard_namesOfAnyLength_moveNothingElse", async () => {
  const positions = async (name: string) => {
    const { aka, ao, clock, screen } = await show({
      game: { aka: named(name), ao: named(name), status: "APPROVED" },
    });
    const parts = [
      clock,
      aka.getByRole("list"),
      ao.getByRole("list"),
      aka.getByText("الأحمر"),
    ].map((part) => {
      const { y, height } = box(part);
      return [y, height].map(Math.round);
    });
    await screen.unmount();
    return parts;
  };
  const short = await positions(shortNames[0]);

  expect(await positions(longNames[0])).toEqual(short);
  expect(await positions(endlessNames[1])).toEqual(short);
});

const lettersOfEveryReach = [
  "علي",
  "يوسف",
  "محيي",
  "إياد",
  "عمرو",
  "Gyögy Papp",
];

test.each(
  themes.flatMap((displayTheme) =>
    lettersOfEveryReach.map((name) => ({ displayTheme, name })),
  ),
)(
  "scoreboard_nameOnOneLine_showsEveryLetterWhole $displayTheme, $name",
  async ({ displayTheme, name }) => {
    const { aka } = await show({
      settings: { displayTheme },
      game: { aka: named(name) },
    });
    const line = aka.getByText(name).element();
    const { font, lineHeight, overflowClipMargin } = getComputedStyle(line);
    const ink = document.createElement("canvas").getContext("2d");
    if (ink === null) {
      throw new Error("No canvas to measure on");
    }
    ink.font = font;
    const measured = ink.measureText(name);
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
      measured;
    // The font's own box is centered on the line, and the letters hang from its baseline.
    const baseline = (parseFloat(lineHeight) - ascent - descent) / 2 + ascent;
    const reach = baseline + measured.actualBoundingBoxDescent;

    expect(reach).toBeLessThanOrEqual(
      line.clientHeight + parseFloat(overflowClipMargin),
    );
    // And over the banner, which starts here.
    expect(line.getBoundingClientRect().top + reach).toBeLessThanOrEqual(
      underNames[displayTheme],
    );
  },
);

const digitCases = themes.flatMap((displayTheme) =>
  digitStyles.map((digits) => ({ displayTheme, digits })),
);

test.each(digitCases)(
  "scoreboard_everyDigit_isAsWideAsTheNext $displayTheme, $digits",
  async (settings) => {
    const { aka, clock } = await show({
      settings,
      game: { aka: { ...named("محمد"), total: 7 } },
    });
    const digits = new Intl.NumberFormat(
      settings.digits === "western" ? "ar-u-nu-latn" : "ar-u-nu-arab",
    );
    const seconds = clock.element().querySelectorAll("bdi")[1];
    const score = aka.getByText(digits.format(7), { exact: true }).element();
    for (const element of [seconds, score]) {
      if (element === undefined) {
        throw new Error("The clock shows no seconds");
      }
      const widths = [...Array(10).keys()].map((digit) => {
        element.textContent = digits.format(digit);
        return element.getBoundingClientRect().width;
      });
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.1);
    }
  },
);

test.each(digitCases)(
  "scoreboard_longestTimesAndScores_fitTheirPlaces $displayTheme, $digits",
  async (settings) => {
    for (const minutes of [3, 10, 59]) {
      const { aka, ao, clock, screen } = await show({
        settings,
        remainingMs: minutes * 60_000,
        game: {
          aka: { ...named("محمد"), total: 28 },
          ao: { ...named("سالم"), total: 10 },
        },
      });
      const digits = new Intl.NumberFormat(
        settings.digits === "western" ? "ar-u-nu-latn" : "ar-u-nu-arab",
      );
      const block = blockOf(clock).getBoundingClientRect();
      const time = document.createRange();
      time.selectNodeContents(clock.element());

      expect(block.width).toBeCloseTo(blockWidths[settings.displayTheme], 0);
      expect(time.getBoundingClientRect().left - block.left).toBeGreaterThan(
        24,
      );
      expect(block.right - time.getBoundingClientRect().right).toBeGreaterThan(
        24,
      );
      const left = box(ao.getByText(digits.format(10), { exact: true }));
      const right = box(aka.getByText(digits.format(28), { exact: true }));
      expect(left.left).toBeGreaterThan(24);
      // Beside the clock's block, or each in the middle of its half, under it.
      const isUnder = settings.displayTheme === "jersey";
      expect(left.right).toBeLessThan((isUnder ? 960 : block.left) - 24);
      expect(right.left).toBeGreaterThan((isUnder ? 960 : block.right) + 24);
      expect(right.right).toBeLessThan(1920 - 24);
      await screen.unmount();
    }
  },
);

// Parts that only touch show a line where they meet at a fraction of a pixel, as at this size.
const fractional = { width: 1001, height: 701 };

/** The colors on screen, by CSS pixel. */
async function pixels() {
  const shot = await page.screenshot({ save: false });
  const image = await createImageBitmap(
    await (await fetch(`data:image/png;base64,${shot}`)).blob(),
  );
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("No canvas to read the screen with");
  }
  context.drawImage(image, 0, 0);
  const perCssPixel = image.width / window.innerWidth;
  return (x: number, y: number) => [
    ...context
      .getImageData(
        Math.floor(x * perCssPixel),
        Math.floor(y * perCssPixel),
        1,
        1,
      )
      .data.slice(0, 3),
  ];
}

/** How far apart two colors are, in their worst channel. */
function apart(color: number[], other: number[]) {
  return Math.max(
    ...color.map((value, channel) => Math.abs(value - (other[channel] ?? 0))),
  );
}

/** How far the pixels down a column get from the band's color. */
function offTheBand(
  at: (x: number, y: number) => number[],
  x: number,
  [top, bottom]: readonly [number, number],
) {
  let worst = 0;
  for (let y = Math.ceil(top); y < Math.floor(bottom); y += 1) {
    worst = Math.max(worst, apart(at(x, y), bandNearBlack));
  }
  return worst;
}

/** The box of the clock's whole block, once a lost connection has been said. */
function wholeBlock(clock: { readonly element: () => Element }) {
  const block = blockOf(clock);
  for (const animation of block.getAnimations({ subtree: true })) {
    animation.finish();
  }
  return block.getBoundingClientRect();
}

/** How far a color is from the closest mix of two others, in its worst channel. */
function offTheMix(color: number[], from: number[], to: number[]) {
  const span = to.map((value, channel) => value - (from[channel] ?? 0));
  const along = color.reduce(
    (sum, value, channel) =>
      sum + (value - (from[channel] ?? 0)) * (span[channel] ?? 0),
    0,
  );
  const length = span.reduce((sum, value) => sum + value * value, 0);
  const share = Math.min(1, Math.max(0, along / length));
  return Math.max(
    ...color.map((value, channel) =>
      Math.abs(value - (from[channel] ?? 0) - share * (span[channel] ?? 0)),
    ),
  );
}

// Rasterizers differ by a level or so; a line that shows is many levels off.
const unseen = 2;

const signage = { displayTheme: "signage" } as const;
const marigold = "rgb(255, 194, 31)";
const signInk = "rgb(27, 23, 16)";

test("scoreboard_signageNearTheEnd_turnsTheClocksSignOver", async () => {
  const sign = ({ clock }: { readonly clock: Parameters<typeof color>[0] }) => [
    getComputedStyle(blockOf(clock)).backgroundColor,
    color(clock),
  ];
  const calm = await show({ settings: signage });
  expect(sign(calm)).toEqual([marigold, signInk]);
  await calm.screen.unmount();

  const near = await show({ settings: signage, remainingMs: 7000 });

  expect(sign(near)).toEqual([signInk, marigold]);
});

test("scoreboard_signage_joinsTheClockAndTheLaddersIntoOneSurface", async () => {
  // Where parts that only touch would show a line.
  const { clock } = await show({ settings: signage }, fractional, 0.25);
  const block = blockOf(clock).getBoundingClientRect();

  const at = await pixels();

  // Down from the clock's block into the strip, and across it from edge to edge.
  const strip = Math.round((1055 * fractional.width) / 1920) + 70;
  for (let y = Math.ceil(block.bottom) - 12; y < strip; y += 1) {
    expect(
      apart(at(fractional.width / 2, y), [255, 194, 31]),
      String(y),
    ).toBeLessThanOrEqual(unseen);
  }
  for (let x = 2; x < fractional.width - 2; x += 1) {
    expect(apart(at(x, strip), [255, 194, 31]), String(x)).toBeLessThanOrEqual(
      unseen,
    );
  }
});

test("scoreboard_signageWithAReasonOfTwoLines_keepsItOnItsSignAndOffTheStrip", async () => {
  const { screen, ao, clock } = await show({
    settings: signage,
    remainingMs: 0,
    game: {
      status: "APPROVED",
      result: aResult({ winner: "AKA", reason: "HANSOKU" }),
    },
  });
  const words = screen.getByText("Hansoku", { exact: true }).element();
  const sign = words.closest("p")?.getBoundingClientRect() ?? new DOMRect();

  expect(words.getBoundingClientRect().top).toBeGreaterThanOrEqual(sign.top);
  expect(box(screen.getByText("استبعاد")).bottom).toBeLessThanOrEqual(
    sign.bottom,
  );
  expect(sign.top).toBeGreaterThan(box(clock).bottom);
  expect(sign.bottom).toBeLessThan(box(ao.getByRole("list")).top - 24);
});

const crimson = [171, 16, 32];
const navy = [11, 63, 145];
const stone = [219, 226, 224];

test.each(digitStyles)(
  "scoreboard_markWithTwoDigits_keepsThemInsideEachSidesSign %s",
  async (digits) => {
    const { aka, ao } = await show({
      settings: { displayTheme: "mark", digits },
      game: {
        aka: { ...named("محمد"), total: 28 },
        ao: { ...named("سالم"), total: 28 },
      },
    });
    const text = new Intl.NumberFormat(
      digits === "western" ? "ar-u-nu-latn" : "ar-u-nu-arab",
    ).format(28);

    const at = await pixels();

    for (const [side, sign] of [
      [aka, crimson],
      [ao, navy],
    ] as const) {
      const score = box(side.getByText(text, { exact: true }));
      const middle = score.left + score.width / 2;
      // Room around the digits, at their corners too, where a circle is narrowest.
      for (const x of [score.left - 10, score.right + 10]) {
        for (const y of [score.top - 10, score.bottom + 10]) {
          expect(apart(at(x, y), sign)).toBeLessThanOrEqual(unseen);
        }
      }
      // A circle has no corners, and a square has: 200 is inside the square and outside the circle.
      const corner = at(middle - 200, score.top + score.height / 2 - 200);
      expect(apart(corner, side === aka ? stone : navy)).toBeLessThanOrEqual(
        unseen,
      );
    }
  },
);

test("scoreboard_markCapitals_standInTheMiddleOfTheirLine", async () => {
  const { aka } = await show({ settings: { displayTheme: "mark" } });
  const step = aka.getByRole("listitem").first().element();
  const ink = document.createElement("canvas").getContext("2d");
  if (ink === null) {
    throw new Error("No canvas to measure on");
  }
  ink.font = getComputedStyle(step).font;
  const {
    fontBoundingBoxAscent: ascent,
    fontBoundingBoxDescent: descent,
    actualBoundingBoxAscent: capital,
  } = ink.measureText("H");

  // As much of the line over a capital as under it, in the font's own box at 64 stage px.
  expect(Math.abs(ascent - capital - descent)).toBeLessThan(2);
});

test("scoreboard_markRefereesCall_isASignOfItsOwnOnTheBoard", async () => {
  const { screen } = await show({
    settings: { displayTheme: "mark" },
    banner: { kind: "hajime", entryId: "1" },
  });
  const words = screen.getByText("Hajime");
  await expect.element(words).toBeVisible();

  const drawn = getComputedStyle(words.element().closest("[style]") as Element);

  expect(drawn.backgroundColor).toBe("rgb(23, 37, 42)");
  expect(color(words)).toBe("rgb(255, 255, 255)");
});

test.each(themes)("scoreboard_banner_coversNoDigit %s", async (theme) => {
  const { screen, aka, clock } = await show({
    settings: { displayTheme: theme },
    game: { aka: { ...named("محمد"), total: 28 } },
    banner: { kind: "score", entryId: "1", side: "AKA", level: "IPPON" },
  });
  const banner = screen.getByText("Ippon").element().closest("[data-side]");
  if (banner === null) {
    throw new Error("No banner");
  }
  const { top, bottom } = banner.getBoundingClientRect();

  // A round digit reaches a little over the height of a capital, which its box has.
  expect(bottom).toBeLessThan(box(aka.getByText("28")).top - 5);
  // Over the clock, or right under it.
  expect(bottom < box(clock).top - 5 || top > box(clock).bottom + 3).toBe(true);
});

const jersey = { displayTheme: "jersey" } as const;
const jerseyRed = [209, 0, 31];
const jerseyBlue = [18, 55, 224];

test.each(digitStyles)(
  "scoreboard_jersey_keepsTheScoresApartFromTheClockTheNamesAndTheLadder %s",
  async (digits) => {
    // Of these the names reach furthest up and down.
    const scores = [
      [28, 10],
      [13, 9],
      [24, 7],
      [6, 5],
    ] as const;
    for (const [aka, ao] of scores) {
      const { screen } = await show({
        settings: { ...jersey, digits },
        game: {
          aka: { ...named(longNames[0]), total: aka },
          ao: { ...named(longNames[1]), total: ao },
          mainClock: { isRunning: false, remainingMs: 90_000 },
        },
      });

      const at = await pixels();

      // Under the clock's block, under the scores and their outline, and over the ladders.
      for (const y of [348, 761, 926]) {
        const strange = [...Array(640).keys()]
          .map((third) => third * 3)
          .filter(
            (x) =>
              Math.abs(x - 960) > 1 &&
              apart(at(x, y), x < 960 ? jerseyBlue : jerseyRed) > unseen,
          );
        expect(strange, `${String(aka)}, line ${String(y)}`).toEqual([]);
      }
      await screen.unmount();
    }
  },
);

test.each(["ar", "en"])(
  "scoreboard_jerseyWithAResultAndALostConnection_tellsBothWholeAndApart %s",
  async (language) => {
    const results = (
      [
        "POINTS",
        "LEAD",
        "SENSHU",
        "HANTEI",
        "HIKIWAKE",
        "HANSOKU",
        "SHIKKAKU",
        "KIKEN",
        "DOUBLE_DISQUALIFICATION",
      ] as const
    ).flatMap((reason) =>
      (["AKA", "AO"] as const).map((winner) => ({ reason, winner })),
    );
    for (const { reason, winner } of results) {
      const { screen, clock, aka, ao, translations } = await show({
        settings: jersey,
        connection: "interrupted",
        game: {
          status: "APPROVED",
          result: aResult({ winner, reason }),
          aka: { ...named("محمد"), hasSenshu: true },
          ao: { ...named("سالم"), hasSenshu: true },
        },
      });
      await translations.changeLanguage(language);
      const block = wholeBlock(clock);
      const notice = screen.getByRole("status");
      const words = [
        ...(blockOf(clock)
          .querySelector("p:not([role])")
          ?.querySelectorAll("span:not(:has(span))") ?? []),
      ].map((term) => term.getBoundingClientRect());
      const [first] = words;
      await expect
        .element(notice)
        .toHaveTextContent(translations.t("scoreboard.connectionLost"));
      const sign = box(notice);
      const label = reason + winner;

      expect(first, label).toBeDefined();
      // Still from the top edge: it grew to the sides only.
      expect(block.top, label).toBeCloseTo(0, 0);
      for (const word of words) {
        // On one line, inside the block and clear of its corners.
        expect(word.top, label).toBeCloseTo(first?.top ?? NaN, 0);
        expect(word.left, label).toBeGreaterThanOrEqual(block.left + 15.5);
        expect(word.right, label).toBeLessThanOrEqual(block.right - 15.5);
        expect(word.bottom, label).toBeLessThanOrEqual(block.bottom);
      }
      // The clock stays in the middle, and the block clear of the sides' labels and badges.
      expect(block.left + block.right).toBeCloseTo(1920, 0);
      for (const side of [aka, ao]) {
        const badge = box(side.getByText("Senshu", { exact: true }));
        expect(
          badge.right < block.left || badge.left > block.right,
          label,
        ).toBe(true);
      }
      expect(sign.left, label).toBeGreaterThanOrEqual(0);
      expect(sign.right, label).toBeLessThanOrEqual(1920);
      expect(sign.right <= block.left || sign.left >= block.right, label).toBe(
        true,
      );
      const word = box(
        screen.getByText(translations.t("terms.meaning.winner"), {
          exact: true,
        }),
      );
      expect(word.right <= sign.left || word.left >= sign.right, label).toBe(
        true,
      );
      await screen.unmount();
    }
  },
);

test.each([
  { name: "score", banner: { kind: "score", side: "AO", level: "IPPON" } },
  {
    name: "longest",
    banner: { kind: "penalty", side: "AKA", level: "HANSOKU_CHUI" },
  },
  { name: "senshu", banner: { kind: "senshu", side: "AKA" } },
  { name: "referee", banner: { kind: "hajime" } },
] as const)(
  "scoreboard_jerseyBanner_coversTheStateAndNothingElse $name",
  async ({ banner }) => {
    for (const language of ["ar", "en"]) {
      const { clock, aka, screen, translations } = await show({
        settings: jersey,
        game: {
          mainClock: { isRunning: false, remainingMs: 90_000 },
          aka: { ...named("محمد"), total: 28, hasSenshu: true },
        },
        banner: { ...banner, entryId: "1" },
      });
      await translations.changeLanguage(language);
      const shown = [...document.querySelectorAll("[style]")].find(
        (element) =>
          element.querySelector("[dir]") !== null &&
          element.closest("section") === null &&
          element.getBoundingClientRect().height < 200,
      );
      if (shown === undefined) {
        throw new Error("No banner");
      }
      const block = blockOf(clock).getBoundingClientRect();
      const end = "side" in banner && banner.side === "AKA" ? "left" : "right";
      await expect
        .poll(() => shown.getBoundingClientRect()[end])
        .toBeCloseTo(block[end], 0);
      await expect
        .poll(() => shown.getBoundingClientRect().bottom)
        .toBeCloseTo(block.bottom, 0);
      const { top, left, right } = shown.getBoundingClientRect();

      expect(top).toBeGreaterThan(box(clock).bottom);
      expect(top).toBeGreaterThan(
        box(aka.getByText("Senshu", { exact: true })).bottom,
      );
      expect(box(aka.getByText("28")).top - 16).toBeGreaterThan(block.bottom);
      for (const part of shown.querySelectorAll("[dir] span")) {
        const word = part.getBoundingClientRect();
        expect(word.left).toBeGreaterThan(left);
        expect(word.right).toBeLessThan(right);
      }
      // Its corner is the block's own.
      expect(
        getComputedStyle(shown)[
          end === "left" ? "borderEndStartRadius" : "borderEndEndRadius"
        ],
      ).toBe("40px");
      await screen.unmount();
    }
  },
);

const belt = { displayTheme: "belt" } as const;
const beltRed = [179, 18, 29];
const beltBlue = [18, 60, 156];
const cloth = [20, 21, 15];
// The line of stitches inside the edge of the knot, with the line itself: stage px.
const seam = 23;

/** The lowest any letter of a name reaches, in stage px. */
function inkBottom(name: { readonly element: () => Element }) {
  const element = name.element();
  const { font, lineHeight } = getComputedStyle(element);
  const ink = document.createElement("canvas").getContext("2d");
  if (ink === null) {
    throw new Error("No canvas to measure on");
  }
  ink.font = font;
  const {
    fontBoundingBoxAscent: ascent,
    fontBoundingBoxDescent: descent,
    actualBoundingBoxDescent: reach,
  } = ink.measureText(element.textContent);
  const lines = Math.round(box(name).height / parseFloat(lineHeight));
  return (
    box(name).top +
    parseFloat(lineHeight) * (lines - 0.5) +
    (ascent - descent) / 2 +
    reach
  );
}

test.each(["ar", "en"])(
  "scoreboard_beltConnectionLost_isToldInsideTheKnotAndCoversNoName %s",
  async (language) => {
    for (const names of [
      longNames,
      ["عبد الرحمن عبد العزيز الشناوي", "علي"] as const,
    ]) {
      const { screen, aka, ao, clock, translations } = await show({
        settings: belt,
        connection: "interrupted",
        game: { aka: named(names[0]), ao: named(names[1]) },
      });
      await translations.changeLanguage(language);
      const before = blockOf(clock).getBoundingClientRect();
      const knot = wholeBlock(clock);
      const words = box(
        screen.getByText(translations.t("scoreboard.connectionLost")),
      );

      expect(knot).toEqual(before);
      expect(words.top).toBeGreaterThan(knot.top);
      expect(words.bottom).toBeLessThan(box(clock).top);
      for (const name of [aka.getByText(names[0]), ao.getByText(names[1])]) {
        expect(inkBottom(name)).toBeLessThan(knot.top);
      }
      await screen.unmount();
    }
  },
);

test("scoreboard_beltWithAnyResult_keepsItBetweenTheClockAndTheStitches", async () => {
  const reasons = [
    "LEAD",
    "SENSHU",
    "WAZA_ARI",
    "HANTEI",
    "HIKIWAKE",
    "HANSOKU",
    "SHIKKAKU",
    "KIKEN",
    "DOUBLE_DISQUALIFICATION",
  ] as const;
  for (const reason of reasons) {
    const { screen, clock, translations } = await show({
      settings: belt,
      game: { status: "APPROVED", result: aResult({ reason }) },
    });
    for (const language of ["ar", "en"]) {
      await translations.changeLanguage(language);
      const knot = blockOf(clock).getBoundingClientRect();
      const words = [
        ...blockOf(clock).querySelectorAll("p span:not(:has(span))"),
      ].map((word) => word.closest("p > span > span, p > span"));
      expect(words.length, reason).toBeGreaterThan(0);
      for (const word of words) {
        const text = document.createRange();
        text.selectNodeContents(word as Element);
        const { left, right } = text.getBoundingClientRect();
        expect(left, reason).toBeGreaterThan(knot.left + seam);
        expect(right, reason).toBeLessThan(knot.right - seam);
      }
      const state = blockOf(clock).querySelector("p")?.getBoundingClientRect();
      expect(state?.top, reason).toBeGreaterThan(box(clock).bottom);
      expect(state?.bottom, reason).toBeLessThanOrEqual(knot.bottom - seam);
    }
    await screen.unmount();
  }
});

test.each(digitStyles)(
  "scoreboard_beltBanner_leavesTheDigitsAndTheNameWhole %s",
  async (digits) => {
    const { screen, aka, clock } = await show({
      settings: { ...belt, digits },
      game: { aka: named("علي") },
      banner: { kind: "score", entryId: "1", side: "AKA", level: "WAZA_ARI" },
    });
    const banner = screen
      .getByText("Waza-ari")
      .element()
      .closest("[data-side]")
      ?.getBoundingClientRect();
    const every = new Intl.NumberFormat(
      digits === "western" ? "ar-u-nu-latn" : "ar-u-nu-arab",
      { useGrouping: false },
    ).format(1234567890);
    const score = aka.getByText(every.slice(-1), { exact: true });
    const ink = document.createElement("canvas").getContext("2d");
    if (ink === null) {
      throw new Error("No canvas to measure on");
    }

    // The boxes end at the baseline, and some digits reach higher than a capital.
    for (const shown of [clock, score]) {
      // In parts: with a numeric style, the whole of a computed font is empty.
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(
        shown.element(),
      );
      ink.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const { actualBoundingBoxAscent: reach } = ink.measureText(every);
      expect(reach).toBeGreaterThan(200);
      expect(box(shown).bottom - reach).toBeGreaterThan(banner?.bottom ?? NaN);
    }
    // It takes the place of the knot's upper corners.
    expect(banner?.top).toBeLessThanOrEqual(
      blockOf(clock).getBoundingClientRect().top,
    );
    expect(banner?.top).toBeGreaterThan(inkBottom(aka.getByText("علي")));
  },
);

test.each(["rounded", "square"] as const)(
  "scoreboard_belt_isStitchedAlongTheBeltsAndInsideTheKnot %s",
  async (corners) => {
    document.documentElement.dataset.corners = corners;
    onTestFinished(() => {
      delete document.documentElement.dataset.corners;
    });
    const { clock } = await show({ settings: belt });
    const knot = blockOf(clock).getBoundingClientRect();

    const at = await pixels();

    // Down each belt, away from its score: where the color is lighter than the belt's own.
    for (const [x, color] of [
      [40, beltBlue],
      [1880, beltRed],
    ] as const) {
      const stitched = [...Array(500).keys()].filter(
        (y) => apart(at(x, 308 + y), color) > unseen,
      );
      expect(stitched).toEqual([
        22, 23, 24, 38, 39, 40, 459, 460, 461, 475, 476, 477,
      ]);
    }
    // Along the knot's upper line: stitches, and gaps between them.
    const line = [...Array(200).keys()].map(
      (x) => apart(at(860 + x, knot.top + 21), cloth) > unseen,
    );
    expect(line).toContain(true);
    expect(line).toContain(false);
    // At its very corner the line is there with square corners only, as the knot itself is.
    const corner = [...Array(12).keys()].some(
      (x) => apart(at(knot.left + 20 + x, knot.top + 21), cloth) > unseen,
    );
    expect(corner).toBe(corners === "square");
    expect(apart(at(knot.left + 2, knot.top + 2), cloth) <= unseen).toBe(
      corners === "square",
    );
  },
);

const bandNearBlack = [18, 18, 18];
test("scoreboard_clockBlockAtAFractionOfAPixel_isOneShape", async () => {
  const { clock } = await show(
    {
      connection: "interrupted",
      game: { mainClock: { isRunning: false, remainingMs: 90_000 } },
    },
    fractional,
    0.25,
  );
  const block = wholeBlock(clock);
  const corner = radius * (fractional.width / 1920);
  const straight = [block.top + corner + 1, block.bottom - corner - 1] as const;

  const at = await pixels();

  // Just inside the block's edge, where no letter reaches.
  expect(offTheBand(at, block.left + 4, straight)).toBeLessThanOrEqual(unseen);
  // On the edge itself, a mix of the block and the half: the same mix all the way down. Drawn twice
  // where two parts meet, it would step there.
  for (const x of [Math.floor(block.left), Math.floor(block.right)]) {
    const edge = at(x, Math.ceil(straight[0]));
    for (let y = Math.ceil(straight[0]); y < straight[1]; y += 1) {
      expect(apart(at(x, y), edge), String(y)).toBeLessThanOrEqual(unseen);
    }
  }
});

test.each([
  { name: "clock", shown: {}, top: 0, bottom: 0 },
  {
    name: "state",
    shown: { game: { mainClock: { isRunning: false, remainingMs: 90_000 } } },
    top: 0,
    bottom: 120,
  },
  {
    name: "lostConnection",
    shown: { connection: "interrupted" },
    top: 120,
    bottom: 0,
  },
] as const)(
  "scoreboard_clockBlock_isRoundAtItsOuterCornersOnly $name",
  async ({ shown, top, bottom }) => {
    const { clock } = await show(shown);
    const digits = box(clock);
    const block = wholeBlock(clock);

    // It grew by a whole row, and the clock did not move.
    expect(block.height).toBeCloseTo(360.4 + top + bottom, 0);
    expect(box(clock)).toEqual(digits);
    const middle = digits.top + digits.height / 2;
    expect(middle - block.top - top).toBeCloseTo(180, 0);

    const at = await pixels();

    const isBand = (x: number, y: number) =>
      apart(at(x, y), bandNearBlack) <= unseen;
    for (const y of [block.top, block.bottom]) {
      // Inside the block, whichever end it is.
      const inward = y === block.top ? 1 : -1;
      for (const x of [block.left, block.right]) {
        const along = x === block.left ? 1 : -1;
        // A circle of 40 leaves 11.7 px at the corner's diagonal.
        expect(isBand(x + along * 9, y + inward * 9)).toBe(false);
        expect(isBand(x + along * 15, y + inward * 15)).toBe(true);
      }
    }
  },
);

test("scoreboard_connectionJustLost_doesNotGrowTheBlockYet", async () => {
  const { clock } = await show({ connection: "interrupted" });

  expect(blockOf(clock).getBoundingClientRect().height).toBeCloseTo(360.4, 0);
  expect(wholeBlock(clock).height).toBeCloseTo(480.4, 0);
});

test.each([
  { name: "score", banner: { kind: "score", side: "AO", level: "IPPON" } },
  { name: "hajime", banner: { kind: "hajime" } },
] as const)(
  "scoreboard_bannerOutOfTheClocksBlock_hidesTheCornersItTakesThePlaceOf $name",
  async ({ banner }) => {
    const { clock, screen } = await show({
      banner: { ...banner, entryId: "1" },
    });
    const block = wholeBlock(clock);
    const shown = screen
      .getByText(banner.kind === "score" ? "Ippon" : "Hajime")
      .element()
      .closest(banner.kind === "score" ? "[data-side]" : "[dir]")
      ?.closest("[style]");
    if (!shown) {
      throw new Error("No banner");
    }
    await expect
      .poll(() => shown.getBoundingClientRect().right)
      .toBeCloseTo(block.right, 0);
    await expect
      .poll(() => shown.getBoundingClientRect().bottom)
      .toBeCloseTo(block.top + radius, 0);

    const at = await pixels();

    // Down the block's edge past where its own corner was: the half never shows.
    expect(
      offTheBand(at, block.right - 2, [block.top, block.top + 100]),
    ).toBeLessThanOrEqual(unseen);
    // The corner is the banner's now.
    const { top } = shown.getBoundingClientRect();
    expect(apart(at(block.right - 5, top + 5), bandNearBlack)).toBeGreaterThan(
      unseen,
    );
  },
);

test("scoreboard_bannerOverTheClocksBlock_showsNoLineOutsideItsEdge", async () => {
  const { clock, screen } = await show(
    {
      connection: "interrupted",
      banner: { kind: "score", entryId: "1", side: "AKA", level: "IPPON" },
    },
    fractional,
  );
  const notice = wholeBlock(clock);
  const corner = radius * (fractional.width / 1920);
  const banner = screen.getByText("Ippon").element().closest("[data-side]");
  if (banner === null) {
    throw new Error("No banner");
  }
  // Slid in: its far end has reached the clock block's edge.
  await expect
    .poll(() => banner.getBoundingClientRect().left)
    .toBeCloseTo(notice.left, 1);
  const { top } = banner.getBoundingClientRect();

  const at = await pixels();

  // From the block above the banner into the banner's own edge, 8 stage px of the band's color.
  // Past the corner of both.
  expect(
    offTheBand(at, notice.left + corner + 2, [notice.top + 2, top + 3]),
  ).toBeLessThanOrEqual(unseen);
});

test("scoreboard_bannerOverAHalf_showsNoLineInsideItsEdge", async () => {
  const { screen } = await show(
    { banner: { kind: "score", entryId: "1", side: "AKA", level: "IPPON" } },
    fractional,
    0.25,
  );
  const banner = screen.getByText("Ippon").element().closest("[data-side]");
  if (banner === null) {
    throw new Error("No banner");
  }
  // Slid in, its far end over the blue half.
  await expect
    .poll(() => banner.getBoundingClientRect().left)
    .toBeCloseTo((568 * fractional.width) / 1920 + 0.25, 0);
  const { left, top } = banner.getBoundingClientRect();

  const at = await pixels();

  // From the edge into the fill, past the rounded corner, never anything but the two.
  const x = left + radius;
  const [edge, fill] = [at(x, top + 2), at(x, top + 10)];
  expect(apart(edge, bandNearBlack)).toBeLessThanOrEqual(unseen);
  for (let y = Math.ceil(top + 2); y < top + 10; y += 1) {
    expect(offTheMix(at(x, y), edge, fill)).toBeLessThanOrEqual(unseen);
  }
});

test.each([
  {
    name: "bout",
    shown: {
      game: { status: "APPROVED", result: aResult({ winner: "AKA" }) },
    },
  },
  { name: "idle", shown: undefined },
] as const)(
  "scoreboard_halvesMeetingAtAFractionOfAPixel_showNoLine $name",
  async ({ shown }) => {
    // A window of whole pixels puts the middle of a board on a whole or a half one, which Edge
    // snaps at a scale factor of 1, the only one this suite has.
    const { aka } = await show(shown, fractional, 0.25);
    const { left, bottom } = box(aka);

    const at = await pixels();

    const y = bottom - 3;
    const [from, to] = [at(left - 3, y), at(left + 3, y)];
    for (let x = left - 2; x <= left + 2; x += 1) {
      // A mix of the two halves' colors: nothing from behind them shows through.
      expect(offTheMix(at(x, y), from, to)).toBeLessThanOrEqual(unseen);
    }
  },
);
