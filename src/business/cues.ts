import type { Game, GameAction, Penalty, Score, SideName } from "./game.ts";
import type { LiveGame } from "./liveGame.ts";

// What the audience's window points out as it happens, and for how long. The board already shows
// the new state: a cue only draws the eye to it, so losing one loses no fact.

/** Something worth pointing out, by the entry that did it. */
export type Cue = { readonly entryId: string } & (
  | {
      readonly kind: "score";
      readonly side: SideName;
      readonly level: Score["level"];
    }
  | {
      readonly kind: "penalty";
      readonly side: SideName;
      readonly level: Penalty["level"];
    }
  | { readonly kind: "senshu"; readonly side: SideName }
  | { readonly kind: "hajime" }
  | { readonly kind: "yame" }
);

type Timed = { readonly cue: Cue; readonly sinceMs: number };

export type Cues = {
  /** Every cue still fresh, marked on the board where it happened, all at once. */
  readonly fresh: readonly Timed[];
  /** The one cue the banner names. */
  readonly banner: Timed | undefined;
  /** The cues whose turn on the banner comes next, in order. */
  readonly waiting: readonly Cue[];
  /** The APPROVE that ended the bout while the window watched. */
  readonly approvalId: string | undefined;
};

export type CueTiming = {
  /** How long a cue lasts when nothing follows it. */
  readonly bannerMs: number;
  /** How long the banner is sure to keep a cue when another waits. */
  readonly bannerMinMs: number;
};

export const noCues: Cues = {
  fresh: [],
  banner: undefined,
  waiting: [],
  approvalId: undefined,
};

/** The cues after the live game went from `previous` to `next`. */
export function followCues(
  cues: Cues,
  previous: LiveGame,
  next: LiveGame,
  nowMs: number,
  timing: CueTiming,
): Cues {
  const game = next.held?.game;
  if (game === undefined) {
    return cues;
  }
  if (game.status === "VOIDED") {
    return noCues;
  }
  const action = next.latestAction;
  const isNews = action !== undefined && action !== previous.latestAction;
  if (isApproved(game)) {
    // The result ends every other cue: from here on the board is about the winner.
    return isNews && isApproval(game, action)
      ? { ...noCues, approvalId: action.entryId }
      : { ...noCues, approvalId: cues.approvalId };
  }
  const standing = keepStanding({ ...cues, approvalId: undefined }, game);
  const cue = isNews ? cueOf(action, previous.held?.game, game) : undefined;
  return settleCues(
    cue === undefined ? standing : raise(standing, cue, nowMs),
    nowMs,
    timing,
  );
}

/** The cues at a later moment: what is over is gone, and the next in turn has the banner. */
export function settleCues(cues: Cues, nowMs: number, timing: CueTiming): Cues {
  const fresh = cues.fresh.filter(
    ({ sinceMs }) => nowMs < sinceMs + timing.bannerMs,
  );
  const isBannerOver =
    cues.banner === undefined ||
    nowMs >= bannerEndMs(cues.banner, cues.waiting, timing);
  const [following, ...waiting] = cues.waiting;
  if (!isBannerOver) {
    return fresh.length === cues.fresh.length ? cues : { ...cues, fresh };
  }
  return {
    ...cues,
    fresh,
    banner:
      following === undefined ? undefined : { cue: following, sinceMs: nowMs },
    waiting,
  };
}

/** When the cues next change by themselves, none when they are at rest. */
export function nextCueChangeMs(
  cues: Cues,
  timing: CueTiming,
): number | undefined {
  const moments = [
    ...cues.fresh.map(({ sinceMs }) => sinceMs + timing.bannerMs),
    ...(cues.banner === undefined
      ? []
      : [bannerEndMs(cues.banner, cues.waiting, timing)]),
  ];
  return moments.length === 0 ? undefined : Math.min(...moments);
}

/** The fresh cue of one kind on one side: what that part of the board marks. */
export function freshCue(
  cues: Cues,
  kind: "score" | "penalty" | "senshu",
  side: SideName,
): Cue | undefined {
  return cues.fresh.find(({ cue }) => cue.kind === kind && cue.side === side)
    ?.cue;
}

function bannerEndMs(
  { sinceMs }: Timed,
  waiting: Cues["waiting"],
  timing: CueTiming,
): number {
  return sinceMs + (waiting.length > 0 ? timing.bannerMinMs : timing.bannerMs);
}

function raise(cues: Cues, cue: Cue, nowMs: number): Cues {
  // One mark for each place on the board: were the newest cancelled, an older one would play again.
  const fresh = [
    ...cues.fresh.filter((other) => !isSamePlace(other.cue, cue)),
    { cue, sinceMs: nowMs },
  ];
  if (!isClockCue(cue)) {
    return { ...cues, fresh, waiting: [...cues.waiting, cue] };
  }
  // The clock runs or it does not: an older word about it would now be wrong.
  const waiting = cues.waiting.filter((other) => !isClockCue(other));
  return cues.banner !== undefined && isClockCue(cues.banner.cue)
    ? { ...cues, fresh, waiting, banner: { cue, sinceMs: nowMs } }
    : { ...cues, fresh, waiting: [...waiting, cue] };
}

function isSamePlace(one: Cue, other: Cue): boolean {
  return (
    one.kind === other.kind &&
    "side" in one &&
    "side" in other &&
    one.side === other.side
  );
}

function isClockCue({ kind }: Cue): boolean {
  return kind === "hajime" || kind === "yame";
}

/** Without what was taken back since: nothing celebrates a cancelled score. */
function keepStanding(cues: Cues, game: Game): Cues {
  const stands = (cue: Cue) => {
    switch (cue.kind) {
      case "score":
        return isOnRecord(sideOf(game, cue.side).scores, cue);
      case "penalty":
        return isOnRecord(sideOf(game, cue.side).penalties, cue);
      case "senshu":
        return sideOf(game, cue.side).hasSenshu;
      case "hajime":
      case "yame":
        return true;
    }
  };
  return {
    ...cues,
    fresh: cues.fresh.filter(({ cue }) => stands(cue)),
    banner:
      cues.banner !== undefined && stands(cues.banner.cue)
        ? cues.banner
        : undefined,
    waiting: cues.waiting.filter(stands),
  };
}

function isOnRecord(
  entries: readonly (Score | Penalty)[],
  { entryId }: Cue,
): boolean {
  return entries.some(
    (entry) => entry.entryId === entryId && !entry.isCancelled,
  );
}

function cueOf(
  { kind, entryId }: GameAction,
  previous: Game | undefined,
  game: Game,
): Cue | undefined {
  switch (kind) {
    case "SCORE":
      return sideNames
        .flatMap((side) =>
          sideOf(game, side).scores.map((score) => ({ ...score, side })),
        )
        .filter((score) => score.entryId === entryId && !score.isCancelled)
        .map(({ side, level }) => ({
          kind: "score" as const,
          entryId,
          side,
          level,
        }))[0];
    case "PENALTY":
      return sideNames
        .flatMap((side) =>
          sideOf(game, side).penalties.map((penalty) => ({ ...penalty, side })),
        )
        .filter(
          (penalty) => penalty.entryId === entryId && !penalty.isCancelled,
        )
        .map(({ side, level }) => ({
          kind: "penalty" as const,
          entryId,
          side,
          level,
        }))[0];
    case "SENSHU_RECORD": {
      // An award to a side that already holds it changes nothing, and a withdrawal is no award.
      const side = sideNames.find(
        (name) =>
          sideOf(game, name).hasSenshu &&
          previous !== undefined &&
          !sideOf(previous, name).hasSenshu,
      );
      return side === undefined ? undefined : { kind: "senshu", entryId, side };
    }
    case "CLOCK_ACTION":
      return clockCueOf(entryId, previous, game);
    case "ASSIGNMENT":
    case "AMENDMENT":
    case "RESULT":
    case "STATUS_CHANGE":
      return undefined;
  }
}

// The clock's own state has the last word: a start after time up starts nothing.
function clockCueOf(
  entryId: string,
  previous: Game | undefined,
  game: Game,
): Cue | undefined {
  const entry = game.clockActions.find(
    (clockAction) => clockAction.entryId === entryId,
  );
  if (entry?.timer !== "MAIN") {
    return undefined;
  }
  const { isRunning } = game.mainClock;
  if (entry.action === "START" && isRunning) {
    return { kind: "hajime", entryId };
  }
  // A stop is also sent when a start may not have landed, and then it stops nothing.
  const before = game.clockActions
    .slice(0, game.clockActions.indexOf(entry))
    .filter(({ timer }) => timer === "MAIN");
  const lastRun = before.findLast(({ action }) => action !== "ADD_TIME");
  // Added after zero, time leaves the clock standing, and no entry says that it ran out.
  const isLeftStanding =
    before.at(-1)?.action === "ADD_TIME" &&
    previous?.mainClock.isRunning === false;
  return entry.action === "PAUSE" &&
    !isRunning &&
    lastRun?.action === "START" &&
    !isLeftStanding
    ? { kind: "yame", entryId }
    : undefined;
}

function isApproved({ status }: Game): boolean {
  return status === "APPROVED";
}

function isApproval(game: Game, { kind, entryId }: GameAction): boolean {
  return (
    kind === "STATUS_CHANGE" &&
    game.statusChanges.some(
      (change) => change.entryId === entryId && change.kind === "APPROVE",
    )
  );
}

const sideNames = ["AKA", "AO"] as const satisfies readonly SideName[];

function sideOf(game: Game, side: SideName) {
  return side === "AKA" ? game.aka : game.ao;
}
