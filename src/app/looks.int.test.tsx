import { domAnimation, LazyMotion } from "motion/react";
import {
  beforeAll,
  expect,
  onTestFinished,
  test as plainTest,
  vi,
} from "vitest";
import { page, userEvent } from "vitest/browser";
import { noCues, type Cue } from "../business/cues.ts";
import type { Game } from "../business/game.ts";
import { aGame, aResult, aSide } from "../business/gameFixture.ts";
import { unloadedGame, type Connection } from "../business/liveGame.ts";
import {
  cornerStyles,
  defaultSettings,
  themes,
  type Settings,
} from "../business/settings.ts";
import { createStore } from "../data/store.ts";
import { aSideView } from "../gateways/gameViewFixture.ts";
import { Scoreboard } from "../screens/shared/Scoreboard.tsx";
import { aChampionship, anAthlete } from "./testing/championshipFixture.ts";
import { test } from "./testing/network.ts";
import { openControlWindow } from "./testing/openControlWindow.tsx";
import { renderWithTranslations } from "./testing/renderWithTranslations.tsx";
import { aScoredGame } from "./testing/scoredGameFixture.ts";

// Pictures of both windows in every theme, to compare with those of an earlier commit:
// `npm run looks`, a suite of its own. See "Pictures of every theme" in the README beside this file.

const athletes = {
  aka: { id: "a", name: "عبد الرحمن عبد العزيز الشناوي" },
  ao: { id: "b", name: "محمد عبد اللطيف أبو زيد" },
};
const longNames = {
  aka: "عبد الرحمن محمد عبد اللطيف نور الدين الشهابي",
  ao: "Abdelrahman Mohamed Abdellatif Elshahaby",
};

type Shown = {
  readonly game?: Partial<Game>;
  readonly remainingMs?: number;
  readonly isRunning?: boolean;
  readonly connection?: Connection;
  readonly banner?: Cue;
  readonly settings?: Partial<Settings>;
};

const aka = aSide({
  athlete: athletes.aka,
  total: 5,
  hasSenshu: true,
  chuiCount: 1,
});
const ao = aSide({ athlete: athletes.ao, total: 3, chuiCount: 2 });
const won = {
  status: "APPROVED",
  result: aResult({ winner: "AKA", reason: "POINTS" }),
} as const;
const byHansoku = {
  status: "APPROVED",
  result: aResult({ winner: "AO", reason: "HANSOKU" }),
  aka: { ...aka, total: 28, hansokuCount: 1 },
  ao: { ...ao, total: 10 },
} as const;
const long = {
  aka: { ...aka, athlete: { id: "a", name: longNames.aka } },
  ao: { ...ao, athlete: { id: "b", name: longNames.ao } },
};
const english = { language: "en" } as const;

const boards: Readonly<Record<string, Shown | undefined>> = {
  paused: {},
  running: { isRunning: true },
  nearEnd: { isRunning: true, remainingMs: 7000 },
  nearEndPaused: { remainingMs: 7000 },
  timeUp: { remainingMs: 0, game: { status: "TIME_UP" } },
  winner: { remainingMs: 0, game: won },
  winnerLongNames: { remainingMs: 0, game: { ...won, ...long } },
  winnerHansoku: { game: byHansoku },
  winnerHansokuLongNames: {
    game: {
      ...byHansoku,
      aka: { ...byHansoku.aka, athlete: long.aka.athlete },
      ao: { ...byHansoku.ao, athlete: long.ao.athlete },
    },
  },
  englishBothDisqualified: {
    game: {
      ...byHansoku,
      result: aResult({
        outcome: "NO_RESULT",
        winner: undefined,
        reason: "DOUBLE_DISQUALIFICATION",
        isBothDisqualified: true,
      }),
    },
    settings: english,
  },
  tenMinutes: {
    remainingMs: 600_000,
    game: { aka: { ...aka, total: 28 }, ao: { ...ao, total: 10 } },
  },
  longNames: { game: long },
  idle: undefined,
  connectionLost: { connection: "interrupted" },
  bannerScore: {
    isRunning: true,
    game: long,
    banner: { kind: "score", entryId: "1", side: "AKA", level: "WAZA_ARI" },
  },
  bannerPenalty: {
    banner: {
      kind: "penalty",
      entryId: "1",
      side: "AO",
      level: "HANSOKU_CHUI",
    },
  },
  bannerReferee: {
    isRunning: true,
    banner: { kind: "hajime", entryId: "1" },
  },
  bannerRefereeNearEnd: {
    isRunning: true,
    remainingMs: 7000,
    banner: { kind: "hajime", entryId: "1" },
  },
  easternArabic: { settings: { digits: "easternArabic" } },
  english: { settings: english },
  englishWinnerSwapped: {
    remainingMs: 0,
    game: won,
    settings: { ...english, leftSide: "AKA" },
  },
};

// Before anything is drawn: which picture is the first with a font is no difference between two runs.
beforeAll(async () => {
  await Promise.all([...document.fonts].map((face) => face.load()));
});

/** Compared with the picture of the same name, once everything that moves has come to rest. */
async function picture(name: string) {
  // An earlier test's pointer may rest on something.
  await userEvent.unhover(document.body);
  await document.fonts.ready;
  for (const animation of document.getAnimations()) {
    animation.finish();
  }
  await expect.element(page.elementLocator(document.body)).toMatchScreenshot(
    name,
    // Edges and all. Edge draws some of them a few levels apart from one run to the next.
    {
      comparatorOptions: {
        threshold: 0.1,
        includeAA: true,
        allowedMismatchedPixels: 0,
      },
    },
  );
}

const looks = themes.flatMap((theme) =>
  cornerStyles.map((corners) => ({ theme, corners })),
);

plainTest.for(
  looks.flatMap((look) =>
    // With square corners, enough of them to see each box.
    Object.keys(boards)
      .filter(
        (state) =>
          look.corners === "rounded" ||
          ["paused", "nearEnd", "winner", "bannerScore"].includes(state),
      )
      .map((state) => ({ ...look, state })),
  ),
)("display $theme, $corners, $state", async ({ theme, corners, state }) => {
  await page.viewport(1920, 1080);
  const shown = boards[state];
  const {
    game,
    remainingMs = 72_000,
    isRunning = false,
    connection = "live",
    banner,
  } = shown ?? {};
  const settings = {
    ...defaultSettings,
    ...shown?.settings,
    displayTheme: theme,
    corners,
  };
  document.documentElement.dataset.corners = corners;
  onTestFinished(() => {
    delete document.documentElement.dataset.corners;
  });
  const mainClock = { isRunning, remainingMs };
  const { translations } = await renderWithTranslations(
    <LazyMotion features={domAnimation} strict>
      <div style={{ position: "fixed", inset: 0 }}>
        <Scoreboard
          followed={
            shown && {
              game: createStore({
                ...unloadedGame,
                connection,
                held: {
                  game: aGame({ mainClock, aka, ao, ...game }),
                  receivedAtMs: 0,
                },
              }),
              mainClock: createStore({
                ...mainClock,
                isTimeUp: remainingMs === 0,
              }),
            }
          }
          cues={
            banner &&
            createStore({ ...noCues, banner: { cue: banner, sinceMs: 0 } })
          }
          settings={settings}
        />
      </div>
    </LazyMotion>,
  );
  await translations.changeLanguage(settings.language);
  // Its half a second of sliding in is Motion's.
  await new Promise((resolve) => setTimeout(resolve, banner ? 700 : 0));
  await picture(`${theme}/display-${corners}-${state}`);
});

function entry(order: number, clockRemainingMs: number, cancelled = false) {
  const id = `e${String(order)}`;
  return {
    exchange: 1,
    clockRemainingMs,
    cancelled,
    meta: { id, order, recordedAt: "2027-01-02T09:00:00Z" },
  };
}
const score = { source: "JUDGES" } as const;
const penalty = { level: "CHUI", infraction: null } as const;

function aBoutUnderWay(start: Parameters<typeof aScoredGame>[0] = {}) {
  return aScoredGame({
    status: "FIGHTING",
    mainClock: { running: false, remainingMs: 72_000 },
    aka: aSideView({
      athlete: { ...athletes.aka, known: true },
      total: 5,
      senshu: true,
      chuiCount: 1,
      scores: [
        { ...score, level: "WAZA_ARI", ...entry(1, 161_000) },
        { ...score, level: "YUKO", ...entry(5, 96_000, true) },
        { ...score, level: "IPPON", ...entry(8, 72_000) },
      ],
      penalties: [{ ...penalty, ...entry(3, 142_000) }],
    }),
    ao: aSideView({
      colour: "blue",
      athlete: { ...athletes.ao, known: true },
      total: 3,
      chuiCount: 2,
      scores: [
        { ...score, level: "YUKO", ...entry(2, 128_000) },
        { ...score, level: "WAZA_ARI", ...entry(6, 104_000) },
      ],
      penalties: [
        { ...penalty, ...entry(4, 117_000) },
        { ...penalty, ...entry(7, 88_000) },
      ],
    }),
    ...start,
  });
}

const suggestedResult = {
  outcome: "WIN",
  winner: "AKA",
  reason: "HANSOKU",
  bothDisqualified: false,
} as const;

type Desk = {
  readonly start?: Parameters<typeof aScoredGame>[0];
  readonly settings?: Partial<Settings>;
  readonly then?: (press: (name: string) => Promise<void>) => Promise<void>;
};

const desks: Readonly<Record<string, Desk>> = {
  paused: {},
  nearEnd: { start: { mainClock: { running: true, remainingMs: 5000 } } },
  nearEndPaused: {
    start: { mainClock: { running: false, remainingMs: 5000 } },
  },
  suggestionRunning: {
    start: {
      mainClock: { running: true, remainingMs: 72_000 },
      suggestedResult,
    },
  },
  suggestion: { start: { suggestedResult } },
  refusal: {
    then: async () => {
      await userEvent.keyboard("q");
    },
  },
  endDialog: {
    then: (press) => press("إنهاء المباراة"),
  },
  setTime: { then: (press) => press("ضبط الوقت") },
  english: { settings: english },
};

test.for(
  looks.flatMap((look) =>
    Object.keys(desks)
      .filter((state) => look.corners === "rounded" || state === "paused")
      .map((state) => ({ ...look, state })),
  ),
)(
  "desk $theme, $corners, $state",
  async ({ theme, corners, state }, { network }) => {
    // The clock stands still, or no two pictures of a running one are the same.
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now());
    const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
    onTestFinished(() => {
      now.mockRestore();
      hasFocus.mockRestore();
    });
    const desk = desks[state] ?? {};
    const game = aBoutUnderWay(desk.start);
    const { screen, settings, translations, press } = await openControlWindow(
      network,
      game,
      "keeper",
    );
    await page.viewport(1366, 690);
    settings.change({ ...desk.settings, theme, displayTheme: theme, corners });
    await userEvent.click(screen.getByRole("button", { name: /الشناوي/ }));
    await expect
      .element(screen.getByRole("region", { name: "AO" }).first())
      .toBeVisible();
    await desk.then?.(press);
    await translations.changeLanguage(settings.getSnapshot().language);
    await picture(`${theme}/desk-${corners}-${state}`);
  },
);

const finished = {
  status: "APPROVED",
  aka: "2",
  ao: "1",
  panel: [],
} as const;
const aWin = {
  outcome: "WIN",
  winner: "AKA",
  reason: "POINTS",
  bothDisqualified: false,
} as const;
const aDraw = {
  outcome: "DRAW",
  winner: null,
  reason: "HIKIWAKE",
  bothDisqualified: false,
} as const;

test.for(themes)("other screens %s", async (theme, { network }) => {
  const { screen, settings, press, openSection, controlSession } =
    await openControlWindow(
      network,
      aChampionship({
        athletes: [anAthlete("1", "أحمد علي", 40), anAthlete("2", "بدر سالم")],
        referees: [anAthlete("r1", "ماجد")],
        games: [
          { id: "g1", status: "NOT_STARTED", aka: "1", ao: "2", panel: [] },
          { ...finished, id: "g2", result: { ...aWin, winner: "AO" } },
          { ...finished, id: "g3", result: aWin },
          { ...finished, id: "g4", result: aDraw },
          { ...finished, id: "g5", status: "VOIDED" },
        ],
      }),
    );
  settings.change({ theme, displayTheme: theme });
  const pictured = async (name: string, there: string) => {
    await expect
      .poll(() =>
        screen
          .getByText(there)
          .elements()
          .some((text) => text.checkVisibility({ visibilityProperty: true })),
      )
      .toBe(true);
    await picture(`${theme}/${name}`);
  };
  await pictured("bouts", "بانتظار البدء");
  await userEvent.click(screen.getByText(/^المنتهية/));
  await pictured("bouts-finished", "تعادل");
  await openSection("اللاعبون");
  await pictured("setup-athletes", "أحمد علي");
  await press("المباريات");
  await pictured("setup-bouts", "بدر سالم");
  await press("الخيارات");
  await pictured("settings", "اللغة");
  controlSession.signOut();
  await pictured("sign-in", "كلمة المرور");
});
