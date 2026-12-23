import { expect, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  cornerStyles,
  themes,
  type Settings,
  type Theme,
} from "../business/settings.ts";
import {
  aChampionship,
  anAthlete,
  type Game,
} from "./testing/championshipFixture.ts";
import { test } from "./testing/network.ts";
import { openControlWindow } from "./testing/openControlWindow.tsx";
import { aSideView } from "../gateways/gameViewFixture.ts";
import { aScoredGame } from "./testing/scoredGameFixture.ts";

// The themes and the corners, on the control window as the page builds it.

type Color = readonly [red: number, green: number, blue: number, alpha: number];

function parsed(color: string): Color {
  if (color === "transparent") {
    return [0, 0, 0, 0];
  }
  const [red = 0, green = 0, blue = 0, alpha = 1] = (
    color.match(/[\d.]+/g) ?? []
  ).map(Number);
  // What a mix of two colors comes to: shares of one, not of 255.
  if (color.startsWith("color(srgb ")) {
    return [red * 255, green * 255, blue * 255, alpha];
  }
  return [red, green, blue, alpha];
}

/** https://www.w3.org/TR/WCAG22/#dfn-relative-luminance */
function luminance([red, green, blue]: Color) {
  const [r = 0, g = 0, b = 0] = [red, green, blue].map((channel) => {
    const part = channel / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: Color, other: Color) {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].toSorted(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

/** One color over another, as the page shows a fill that lets some through. */
function over([red, green, blue, alpha]: Color, below: Color): Color {
  const mixed = [red, green, blue].map(
    (channel, index) => channel * alpha + (below[index] ?? 0) * (1 - alpha),
  );
  return [mixed[0] ?? 0, mixed[1] ?? 0, mixed[2] ?? 0, 1];
}

/** From where to where a named part of a grid goes, as shares of all its tracks. */
function shareOf(tracks: string, part: string) {
  const lines = new Map<string, number>();
  let at = 0;
  for (const [, names, size] of tracks.matchAll(/\[([^\]]*)\]|([\d.]+)px/g)) {
    names?.split(" ").forEach((name) => lines.set(name, at));
    at += Number(size ?? 0);
  }
  return [`${part}-start`, `${part}-end`].map(
    (line) => (lines.get(line) ?? NaN) / at,
  ) as [number, number];
}

/**
 * The color a half of the board has under this part of it. It is a box of its own in the half's grid
 * (SidePanel.module.css), so a part can stand beside it, on the board's fill.
 */
function sideFill(half: Element, part: Element): Color {
  const { backgroundColor, content } = getComputedStyle(half, "::before");
  const [from, to] = shareOf(getComputedStyle(half).gridTemplateRows, "side");
  const around = half.getBoundingClientRect();
  const { top, height } = part.getBoundingClientRect();
  const middle = (top + height / 2 - around.top) / around.height;
  return content === "none" || middle < from || middle > to
    ? parsed("transparent")
    : parsed(backgroundColor);
}

/** The color behind what an element draws: its own fill, over whatever is around it. */
function behind(element: Element): Color {
  const through: Color[] = [];
  for (let at: Element | null = element; at !== null; at = at.parentElement) {
    const own = parsed(getComputedStyle(at).backgroundColor);
    const fill =
      own[3] === 0 && at.matches("section[data-side]")
        ? sideFill(at, element)
        : own;
    if (fill[3] === 1) {
      return through.reduceRight((below, color) => over(color, below), fill);
    }
    through.push(fill);
  }
  throw new Error("Nothing is behind it");
}

/** Every visible text and field value under 4.5:1. What is off on a side's color is left out. */
function weakTexts() {
  return [...document.body.querySelectorAll("*")]
    .filter(
      (element) =>
        (element.matches("input, select") ||
          [...element.childNodes].some(
            (node) =>
              node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
          )) &&
        !element.matches(
          "option, title, style, script, [type=radio], [type=checkbox]",
        ) &&
        element.checkVisibility({ visibilityProperty: true }) &&
        element.closest('section[data-side] [aria-disabled="true"]') === null,
    )
    .map((element) => ({
      text: element.textContent || element.outerHTML,
      ratio: contrast(parsed(getComputedStyle(element).color), behind(element)),
    }))
    .filter(({ ratio }) => ratio < 4.5);
}

/**
 * Every field and button in use that is drawn as a box, and whose edge and inside are both under 3:1
 * against what is around it. One with no edge, such as a view in the bar, is known by its text.
 */
function weakMarks() {
  return [
    ...document.querySelectorAll(
      "button, select, input:not([type=radio], [type=checkbox]), label:has([type=radio])",
    ),
  ]
    .filter(
      (element) =>
        element.checkVisibility({ visibilityProperty: true }) &&
        !element.matches(':disabled, [aria-disabled="true"]'),
    )
    .map((element) => {
      const drawn = getComputedStyle(element);
      const around = behind(element.parentElement ?? element);
      const edge =
        drawn.borderTopWidth === "0px"
          ? parsed("transparent")
          : parsed(drawn.borderTopColor);
      return {
        mark: element.outerHTML,
        isBox: edge[3] > 0,
        ratio: Math.max(
          contrast(edge, around),
          contrast(behind(element), around),
        ),
      };
    })
    .filter(({ isBox, ratio }) => isBox && ratio < 3);
}

function weakParts() {
  return [...weakTexts(), ...weakMarks()];
}

const names = [anAthlete("1", "أحمد علي", 40), anAthlete("2", "بدر سالم")];

function championship(...games: readonly Partial<Game>[]) {
  return aChampionship({
    athletes: names,
    referees: [anAthlete("r1", "ماجد")],
    games: games.map((game, index) => ({
      id: `g${String(index)}`,
      status: "NOT_STARTED",
      aka: "1",
      ao: "2",
      panel: [],
      ...game,
    })),
  });
}

type Opened = Awaited<ReturnType<typeof openControlWindow>>;

/** The bout chosen and its desk on the page. */
async function openDesk({ screen }: Opened) {
  await userEvent.click(screen.getByRole("button", { name: /محمد/ }));
  await expect
    .element(screen.getByRole("region", { name: "AO" }).first())
    .toBeVisible();
}

test.for(themes)(
  "everyScreen_%s_keepsItsPartsReadable",
  async (theme, { network }) => {
    const opened = await openControlWindow(
      network,
      championship({}, { status: "APPROVED" }),
    );
    const { screen, settings, press, openSection, controlSession } = opened;
    settings.change({ theme });
    const seen = async (
      what: string,
      there: string | RegExp,
      role: "heading" | "rowheader" | "option" | "paragraph" = "paragraph",
    ) => {
      await expect
        .element(screen.getByRole(role).filter({ hasText: there }).first())
        .toBeVisible();
      expect(weakParts(), what).toEqual([]);
    };

    await seen("bouts", "بانتظار البدء", "heading");
    await openSection("اللاعبون");
    await seen("athletes", "أحمد علي", "rowheader");
    await press("الحكام");
    await seen("referees", "ماجد", "rowheader");
    await press("المباريات");
    await seen("bouts setup", "إضافة مباراة", "heading");
    // With a side missing, its problem is told on the side's color; and the names found are open.
    await press("إضافة المباراة");
    await userEvent.click(screen.getByRole("combobox").first());
    await seen("bout form", "أحمد علي", "option");
    await press("الحسابات");
    await seen("accounts", "إضافة حساب", "heading");
    await press("الخيارات");
    await userEvent.fill(screen.getByRole("spinbutton"), "0");
    await seen("settings", /يلزم إدخال عدد صحيح/);
    controlSession.signOut();
    await press("تسجيل الدخول");
    await seen("sign-in", "يلزم إدخال اسم المستخدم.");
  },
);

test.for(themes)(
  "everyScreen_%sWhileABoutRuns_keepsTheLockReadable",
  async (theme, { network }) => {
    const { screen, settings, press } = await openControlWindow(
      network,
      championship({ status: "FIGHTING" }),
    );
    settings.change({ theme });

    await press("الإعداد");

    await expect.element(screen.getByRole("main")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "المباريات" }))
      .not.toBeInTheDocument();
    expect(weakParts()).toEqual([]);
  },
);

test.for(themes)(
  "desk_%s_keepsItsPartsReadableInEveryState",
  async (theme, { network }) => {
    const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
    onTestFinished(() => {
      hasFocus.mockRestore();
    });
    const game = aScoredGame({
      status: "FIGHTING",
      mainClock: { running: false, remainingMs: 12_000 },
    });
    game.account = { username: "keeper", role: "ADMIN" };
    const opened = await openControlWindow(network, game, "keeper");
    const { screen, settings, press } = opened;
    settings.change({ theme });
    await openDesk(opened);

    // Near the end, with entries in the log, one of them cancelled, and a refusal said.
    await userEvent.keyboard("s");
    await userEvent.keyboard("j");
    await expect.poll(() => game.writes.length).toBe(2);
    await userEvent.click(
      screen.getByRole("button", { name: "تراجع عن الأزرق، نقطتان" }).last(),
    );
    await expect.element(screen.getByText("ملغى")).toBeVisible();
    await userEvent.keyboard("{Shift>}z{/Shift}");
    await expect.element(screen.getByText(/^لا توجد عقوبة/)).toBeVisible();
    expect(weakParts(), "near the end").toEqual([]);

    await press("ضبط الوقت");
    await expect.element(screen.getByRole("dialog")).toBeVisible();
    expect(weakParts(), "set time").toEqual([]);
    await userEvent.keyboard("{Escape}");
    await press("إنهاء المباراة");
    await expect.element(screen.getByRole("radio").first()).toBeVisible();
    expect(weakParts(), "ending").toEqual([]);
    await userEvent.keyboard("{Escape}");

    // The keys go to another window.
    hasFocus.mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    await expect.element(screen.getByRole("alert").first()).toBeVisible();
    expect(weakParts(), "lost keys").toEqual([]);
  },
);

test.for(themes)(
  "suggestion_%s_isReadableWhileTheClockRunsAndOnceItStops",
  async (theme, { network }) => {
    const suggestedResult = {
      outcome: "WIN",
      winner: "AKA",
      reason: "HANSOKU",
      bothDisqualified: false,
    } as const;
    for (const running of [true, false]) {
      const opened = await openControlWindow(
        network,
        aScoredGame({
          status: "FIGHTING",
          mainClock: { running, remainingMs: 90_000 },
          suggestedResult,
        }),
        "keeper",
      );
      const { screen, settings } = opened;
      settings.change({ theme });
      await openDesk(opened);

      await expect
        .element(screen.getByText(/^استبعاد الأزرق من المباراة/))
        .toBeVisible();
      expect(weakParts(), running ? "running" : "stopped").toEqual([]);
      await screen.unmount();
    }
  },
);

const aWin = {
  outcome: "WIN",
  winner: "AKA",
  reason: "HANSOKU",
  bothDisqualified: false,
  suggested: null,
  meta: { id: "result-1", order: 1, recordedAt: "2027-01-02T09:00:00Z" },
} as const;

test.for(
  themes.flatMap((theme) =>
    [
      { state: "paused", remainingMs: 60_000 },
      { state: "near the end", remainingMs: 9000 },
      { state: "won", remainingMs: 0, winner: "AKA" },
      { state: "won by the other", remainingMs: 0, winner: "AO" },
    ].map((shown) => ({ theme, ...shown })),
  ),
)(
  "display_$theme, $state, keepsItsPartsReadable",
  async ({ theme, remainingMs, winner }, { network }) => {
    const side = { senshu: true, chuiCount: 2, total: 8 };
    const opened = await openControlWindow(
      network,
      aScoredGame({
        status: winner === undefined ? "FIGHTING" : "APPROVED",
        mainClock: { running: false, remainingMs },
        currentResult:
          winner === undefined
            ? null
            : { ...aWin, winner: winner as "AKA" | "AO" },
        aka: aSideView({ ...side, athlete: named("a", "محمد") }),
        ao: aSideView({ ...side, athlete: named("b", "Omar") }),
      }),
      "keeper",
    );
    opened.settings.change({ theme, displayTheme: theme });
    if (winner !== undefined) {
      await userEvent.click(opened.screen.getByText(/^المنتهية/));
    }
    await userEvent.click(opened.screen.getByRole("button", { name: /محمد/ }));
    await expect
      .element(opened.screen.getByRole("listitem").first())
      .toBeVisible();
    if (winner !== undefined) {
      await expect.element(opened.screen.getByText("الفائز")).toBeVisible();
    }

    expect(weakParts()).toEqual([]);
  },
);

function named(id: string, name: string) {
  return { id, name, known: true };
}

/** What the preview draws with: every color in it, element by element. */
function previewColors({ screen }: Opened) {
  const preview = screen
    .getByRole("region", { name: "AO" })
    .last()
    .element()
    .closest("[data-theme]");
  if (preview === null || preview === document.documentElement) {
    throw new Error("The preview has no theme of its own");
  }
  return [preview, ...preview.querySelectorAll("*")].map((element) => {
    const { color, backgroundColor, borderColor, fontFamily } =
      getComputedStyle(element);
    return [color, backgroundColor, borderColor, fontFamily];
  });
}

function radii({ screen }: Opened) {
  const radius = (element: Element | null | undefined) =>
    element ? getComputedStyle(element).borderStartStartRadius : "missing";
  const ao = screen.getByRole("region", { name: "AO" });
  return {
    panel: radius(ao.first().element()),
    button: radius(ao.getByRole("button", { name: /^Yuko/ }).element()),
    key: radius(ao.first().element().querySelector("kbd")),
    preview: radius(ao.last().element().closest("[data-theme]")?.parentElement),
    clock: radius(
      screen.getByRole("timer").last().element().parentElement?.parentElement,
    ),
    // What means something by its shape.
    step: radius(ao.last().getByRole("listitem").first().element()),
  };
}

/** Every box's corners when they are rounded, by the theme. */
function round(theme: Theme) {
  const boxes: Partial<Record<Theme, string>> = {
    refined: "8px",
    mark: "2px",
    jersey: "0px",
    belt: "8px",
  };
  const box = boxes[theme] ?? "12px";
  return {
    panel: box,
    button: box,
    key: { mark: "2px", jersey: "0px" }[theme as string] ?? "6px",
    preview: box,
    clock: "40px",
    step: "0px",
  };
}

/** What the control window stands on. */
const surfaces = {
  refined: "rgb(18, 18, 18)",
  signage: "rgb(27, 23, 16)",
  dark: "rgb(18, 18, 18)",
  light: "rgb(243, 245, 248)",
  mark: "rgb(238, 242, 241)",
  jersey: "rgb(12, 12, 14)",
  belt: "rgb(217, 226, 198)",
} as const satisfies Record<Theme, string>;

const looks = themes.flatMap((theme) =>
  cornerStyles.map((corners) => ({ theme, corners })),
);

test.for(looks)(
  "desk_lookChanged_appliesAtOnceAndLeavesThePreviewItsColors $theme, $corners",
  async ({ theme, corners }, { network }) => {
    const opened = await openControlWindow(network, aScoredGame(), "keeper");
    await openDesk(opened);
    const before = previewColors(opened);
    expect(radii(opened)).toEqual(round("refined"));

    opened.settings.change({ theme, corners });

    expect(radii(opened)).toEqual(
      corners === "rounded"
        ? round(theme)
        : Object.fromEntries(
            Object.keys(round(theme)).map((box) => [box, "0px"]),
          ),
    );
    expect(previewColors(opened)).toEqual(before);
    const surface = getComputedStyle(document.documentElement).backgroundColor;
    expect(surface).toBe(surfaces[theme]);
  },
);

test("preview_signage_roundsItsStepsAndTheTopOfTheClockUntilCornersAreSquare", async ({
  network,
}) => {
  const opened = await openControlWindow(network, aScoredGame(), "keeper");
  await openDesk(opened);
  opened.settings.change({ displayTheme: "signage" });
  await expect.poll(() => radii(opened).clock).toBe("56px");
  // In the ladder's own text, 64 stage px.
  expect(radii(opened).step).toBe("20px");

  opened.settings.change({ corners: "square" });

  expect(radii(opened)).toMatchObject({ clock: "0px", step: "0px" });
});

test("desk_mark_isASheetWithTheSidesColorAtItsTopAndInItsMarks", async ({
  network,
}) => {
  const opened = await openControlWindow(
    network,
    aScoredGame({
      status: "FIGHTING",
      mainClock: { running: false, remainingMs: 60_000 },
      aka: aSideView({ senshu: true, athlete: named("a", "محمد") }),
      ao: aSideView({ athlete: named("b", "سالم") }),
    }),
    "keeper",
  );
  opened.settings.change({ theme: "mark" });
  await openDesk(opened);
  // On either side of the preview, which has the same two.
  const halfOf = (side: "AKA" | "AO") => {
    const halves = opened.screen.getByRole("region", { name: side });
    return side === "AO" ? halves.first() : halves.last();
  };
  const white = [255, 255, 255, 1];

  for (const [side, color] of [
    ["AKA", [171, 16, 32, 1]],
    ["AO", [11, 63, 145, 1]],
  ] as const) {
    const half = halfOf(side);
    const score = half.getByRole("button", { name: /^Yuko/ }).element();
    const total = half.getByRole("status").element();

    expect(behind(half.element())).toEqual(white);
    expect(behind(total)).toEqual(color);
    expect(parsed(getComputedStyle(total).color)).toEqual(white);
    expect(parsed(getComputedStyle(score).color)).toEqual(color);
    expect(parsed(getComputedStyle(score).borderTopColor)).toEqual(color);
  }
  // Held is filled; what the other side holds is off, and still read on the sheet.
  const senshuOf = (side: "AKA" | "AO") =>
    halfOf(side)
      .getByRole("button", { name: /^Senshu/ })
      .element();
  const [held, off] = [senshuOf("AKA"), senshuOf("AO")];
  expect(behind(held)).toEqual([171, 16, 32, 1]);
  expect(off).toHaveAttribute("aria-disabled", "true");
  expect(
    contrast(parsed(getComputedStyle(off).color), behind(off)),
  ).toBeGreaterThan(4.5);
});

test("preview_jersey_roundsTheFootOfTheClockUntilCornersAreSquare", async ({
  network,
}) => {
  const opened = await openControlWindow(network, aScoredGame(), "keeper");
  await openDesk(opened);
  opened.settings.change({ displayTheme: "jersey" });
  const block = () =>
    getComputedStyle(
      opened.screen.getByRole("timer").last().element().parentElement
        ?.parentElement as Element,
    );
  await expect.poll(() => block().borderEndEndRadius).toBe("40px");
  expect(block().borderEndStartRadius).toBe("40px");
  expect(block().borderStartStartRadius).toBe("0px");

  opened.settings.change({ corners: "square" });

  expect(block().borderEndEndRadius).toBe("0px");
});

test("log_jersey_hasItsRowsInTheSidesColorAndACancelledOneInNone", async ({
  network,
}) => {
  const entry = (order: number, cancelled: boolean) => ({
    source: "JUDGES" as const,
    level: "YUKO" as const,
    exchange: 1,
    clockRemainingMs: 60_000,
    cancelled,
    meta: {
      id: `e${String(order)}`,
      order,
      recordedAt: "2027-01-02T09:00:00Z",
    },
  });
  const opened = await openControlWindow(
    network,
    aScoredGame({
      aka: aSideView({
        athlete: named("a", "محمد"),
        scores: [entry(1, false), entry(2, true)],
      }),
      ao: aSideView({ athlete: named("b", "Omar"), scores: [entry(3, false)] }),
    }),
    "keeper",
  );
  await openDesk(opened);
  const fills = () =>
    [...document.querySelectorAll("li[data-side]")].map((row) => [
      row.getAttribute("data-side"),
      row.getAttribute("data-cancelled"),
      parsed(getComputedStyle(row).backgroundColor).map(Math.round),
    ]);
  expect(fills()).toHaveLength(3);
  const plain = [36, 36, 36, 1];
  expect(fills()).toContainEqual(["AKA", "false", plain]);

  opened.settings.change({ theme: "jersey" });

  // A little over half of the side's color, in black.
  expect(fills()).toContainEqual(["AKA", "false", [120, 5, 23, 1]]);
  expect(fills()).toContainEqual(["AO", "false", [15, 36, 129, 1]]);
  expect(fills()).toContainEqual(["AKA", "true", [0, 0, 0, 0]]);
});

test("preview_belt_roundsItsStepsAndTheClockUntilCornersAreSquare", async ({
  network,
}) => {
  const opened = await openControlWindow(network, aScoredGame(), "keeper");
  await openDesk(opened);
  opened.settings.change({ displayTheme: "belt" });
  await expect.poll(() => radii(opened).clock).toBe("56px");
  // In the ladder's own text, 64 stage px.
  expect(radii(opened).step).toBe("14px");

  opened.settings.change({ corners: "square" });

  expect(radii(opened)).toMatchObject({ clock: "0px", step: "0px" });
});

test("desk_belt_stitchesTheHalvesOverWhatIsOnThem", async ({ network }) => {
  const opened = await openControlWindow(network, aScoredGame(), "keeper");
  await openDesk(opened);
  const half = opened.screen
    .getByRole("region", { name: "AO" })
    .first()
    .element();
  const stitching = () => getComputedStyle(half).backgroundImage;
  expect(stitching()).toBe("none, none");

  opened.settings.change({ theme: "belt" });

  // Two lines, the lower one ending over the first row.
  expect(stitching()).toMatch(/^linear-gradient\(.* 13px, .* 0px\), none$/);
  const { top } = half.getBoundingClientRect();
  const header = half.querySelector("header")?.getBoundingClientRect();
  expect(header?.top).toBeGreaterThanOrEqual(top + 13);
});

test("preview_displaysThemeChanged_followsItAndTheWindowDoesNot", async ({
  network,
}) => {
  const opened = await openControlWindow(network, aScoredGame(), "keeper");
  await openDesk(opened);
  const { screen, settings } = opened;
  settings.change({ theme: "light" });
  const fonts = () =>
    [screen.getByRole("timer").last(), screen.getByRole("timer").first()].map(
      (clock) => getComputedStyle(clock.element()).fontFamily.split(",")[0],
    );
  expect(fonts()).toEqual([
    '"Alexandria Digits Variable"',
    '"Noto Sans Arabic Variable"',
  ]);

  settings.change({ theme: "refined", displayTheme: "dark" });

  await expect
    .poll(fonts)
    .toEqual(['"Noto Sans Arabic Variable"', '"Alexandria Digits Variable"']);
});

test.for(themes)(
  "focusRing_%s_standsOutOnASideAsOnTheSurface",
  async (theme, { network }) => {
    const opened = await openControlWindow(network, aScoredGame(), "keeper");
    const { screen, settings } = opened;
    settings.change({ theme });
    await openDesk(opened);
    const yuko = screen.getByRole("button", { name: /^Yuko/ }).first();
    const signOut = screen.getByRole("button", { name: "تسجيل الخروج" });

    for (const button of [yuko.element(), signOut.element()]) {
      button.focus({ focusVisible: true });
      const { outlineColor, outlineStyle } = getComputedStyle(button);
      const around = behind(button.parentElement ?? button);
      expect(outlineStyle).toBe("solid");
      expect(contrast(parsed(outlineColor), around)).toBeGreaterThan(3);
    }
  },
);

test("settingsView_eitherLanguageOrLook_staysInTheMiddle", async ({
  network,
}) => {
  const { screen, settings, translations, press } = await openControlWindow(
    network,
    championship(),
    "keeper",
  );
  await page.viewport(1366, 690);
  await press("الخيارات");
  const group = () =>
    document.querySelector("fieldset")?.getBoundingClientRect() ??
    new DOMRect();
  const legend = () =>
    document.querySelector("legend")?.getBoundingClientRect() ?? new DOMRect();
  const column = group();

  expect(column.width).toBe(400);
  expect(column.left + column.width / 2).toBeCloseTo(683, 0);
  // Inside, the texts start where the language reads from.
  expect(legend().right).toBeCloseTo(column.right, 0);

  const sideways = () => [group().left, group().right];
  const looksSeen: Partial<Settings>[] = [
    { theme: "light" },
    { corners: "square" },
  ];
  for (const look of looksSeen) {
    settings.change(look);
    expect(sideways()).toEqual([column.left, column.right]);
  }
  // A message can make the page scroll. This browser draws no scrollbar, so its room is taken here.
  const root = document.documentElement;
  onTestFinished(() => {
    root.style.removeProperty("scrollbar-gutter");
  });
  await userEvent.fill(screen.getByRole("spinbutton"), "0");
  await expect.element(screen.getByRole("spinbutton")).toBeInvalid();
  root.style.setProperty("scrollbar-gutter", "stable");
  const main = screen.getByRole("main").element().getBoundingClientRect();
  expect(main.width).toBeLessThan(1366);
  expect(sideways()).toEqual([column.left, column.right]);

  await translations.changeLanguage("en");

  expect(sideways()).toEqual([column.left, column.right]);
  expect(legend().left).toBeCloseTo(column.left, 0);
});

test("desk_nameOfOneEndlessWord_leavesTheScoreInItsPlace", async ({
  network,
}) => {
  const name = "Abdelrahmanabdelmoneimabdellatifelshahaby";
  const game = aScoredGame({
    aka: aSideView({ athlete: { id: "a", name, known: true } }),
  });
  const opened = await openControlWindow(network, game, "keeper");
  await userEvent.click(
    opened.screen.getByRole("button", { name: new RegExp(name) }),
  );
  const half = opened.screen.getByRole("region", { name: "AKA" }).last();
  await expect.element(half.getByRole("status")).toBeVisible();
  const panel = half.element().getBoundingClientRect();
  const score = half.getByRole("status").element().getBoundingClientRect();

  expect(score.left).toBeCloseTo(panel.left + 16, 0);
  expect(score.right).toBeLessThan(panel.right);
});

test("desk_nameEndingInAYeh_keepsItsDots", async ({ network }) => {
  const name = "الشناوي";
  const game = aScoredGame({
    aka: aSideView({ athlete: { id: "a", name, known: true } }),
  });
  const opened = await openControlWindow(network, game, "keeper");
  await userEvent.click(opened.screen.getByRole("button", { name: /الشناوي/ }));
  const shown = opened.screen
    .getByRole("region", { name: "AKA" })
    .last()
    .getByText(name);
  await expect.element(shown).toBeVisible();
  await document.fonts.ready;
  const line = shown.element();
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

  expect(baseline + measured.actualBoundingBoxDescent).toBeLessThanOrEqual(
    line.clientHeight + parseFloat(overflowClipMargin),
  );
});

test.for(themes)(
  "desk_%s_holdsTheLongestWordsInTheirButtons",
  async (theme, { network }) => {
    const athlete = (id: string, name: string) => ({ id, name, known: true });
    const game = aScoredGame({
      status: "FIGHTING",
      mainClock: { running: false, remainingMs: 600_000 },
      aka: aSideView({
        total: 28,
        athlete: athlete("a", "محمد عبد الرحمن عبد العزيز نور الدين الشناوي"),
      }),
      ao: aSideView({
        total: 28,
        athlete: athlete("b", "Abdelrahman Mohamed Abdellatif Elshahaby"),
      }),
    });
    const opened = await openControlWindow(network, game, "keeper");
    const { settings, translations } = opened;
    settings.change({ theme });
    await openDesk(opened);
    await page.viewport(1366, 690);
    // The final warning, which is the longest to take back, and then the withdrawn advantage.
    for (const key of ["m", "m", "m", "m", "z", "z", "z", "z", "p", "p"]) {
      const { length } = game.writes;
      await userEvent.keyboard(key);
      await expect.poll(() => game.writes.length).toBe(length + 1);
    }
    for (const language of ["ar", "en"]) {
      await translations.changeLanguage(language);
      await document.fonts.ready;

      const parts = [...document.querySelectorAll("main button, main output")];
      expect(parts.length).toBeGreaterThan(20);
      // A pixel to spare: both widths are rounded.
      expect(
        parts
          .filter(
            ({ scrollWidth, clientWidth }) => scrollWidth > clientWidth + 1,
          )
          .map(({ outerHTML }) => outerHTML),
        language,
      ).toEqual([]);
      expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(690);
    }
  },
);
