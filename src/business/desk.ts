import type {
  AbsoluteAction,
  BlockedReason,
  BoutAction,
  ClockPress,
  MeantPress,
} from "./boutAction.ts";
import type { Game } from "./game.ts";
import type { LiveGame } from "./liveGame.ts";

// What became of each thing the scorekeeper did, so nothing is ever lost without a word.

/** The backend's warnings: the action was recorded all the same. */
export type Warning =
  | "TIME_SHOWN_OUT_OF_TOLERANCE"
  | "CLOCK_REMAINING_OUT_OF_TOLERANCE"
  | "SCORE_BEFORE_START"
  | "SCORE_AFTER_LATE_SCORE_WINDOW"
  | "SCORE_AFTER_RESULT"
  | "CHUI_OVER_LIMIT"
  | "HANSOKU_WITHOUT_HANSOKU_CHUI"
  | "CLOCK_ACTION_AFTER_RESULT"
  | "START_AFTER_TIME_UP"
  | "CLOCK_INTERRUPTED"
  | "ASSIGNMENT_AFTER_START"
  | "SETTINGS_CHANGE_AFTER_ENTRIES"
  | "RESULT_BEFORE_START"
  | "RESULT_WHILE_DECIDED"
  | "RESULT_DIFFERS_FROM_SUGGESTION"
  | "SUGGESTION_DIFFERS_FROM_RESULT"
  | "SENSHU_BEFORE_START"
  | "SENSHU_AFTER_RESULT"
  | "SENSHU_WHEN_BOTH_SCORED"
  | "SENSHU_WITHDRAWN_NOT_HELD"
  | "SENSHU_AFTER_CLOSED"
  | "SENSHU_HOLDER_AVOIDING_COMBAT"
  | "SENSHU_HOLDER_WITHOUT_UNOPPOSED_SCORE"
  | "FORMAT_COMBINATION"
  | "SUGGESTION_UNAVAILABLE"
  | "HISTORY_INCONSISTENT";

/** What the scorekeeper asked for: a press until it is decided, then the action it came to. */
export type Asked = MeantPress | BoutAction | AbsoluteAction;

/**
 * `unanswered`: no answer came, so whether it was recorded shows only once the game is read again.
 * `notSent`: it was waiting behind one that failed. `signedOut`: the credentials were refused.
 */
export type FailureReason =
  "refused" | "changed" | "signedOut" | "unanswered" | "notSent";

export type Failure = {
  /** The id the entry was sent with. */
  readonly entryId: string;
  readonly asked: Asked;
  readonly reason: FailureReason;
  /**
   * From when a read of the game tells whether it was recorded: until then the backend may still be
   * at work on it. On the client's monotonic clock, as `HeldGame.receivedAtMs` is.
   */
  readonly settledFromMs: number;
};

export type Pending = { readonly entryId: string; readonly asked: Asked };

export type Desk = {
  /** The press being recorded, then those waiting behind it. */
  readonly pending: readonly Pending[];
  /**
   * The clock was seen to stop, or a press on it was given up on, a moment ago: too short for anyone
   * to have seen that and meant a start.
   */
  readonly isStartTooSoon: boolean;
  readonly failures: readonly Failure[];
  /** What became of the last press that did not fail. */
  readonly last:
    | {
        readonly kind: "recorded";
        readonly action: BoutAction;
        readonly warnings: readonly Warning[];
      }
    | { readonly kind: "blocked"; readonly reason: BlockedReason }
    | undefined;
  /** The clock actions the backend made itself after it stopped with the clock running. */
  readonly interruptionIds: readonly string[];
};

export const emptyDesk: Desk = {
  pending: [],
  isStartTooSoon: false,
  failures: [],
  last: undefined,
  interruptionIds: [],
};

/**
 * What the clock's button says, and what the next press on the clock does. It is a start only when
 * the clock is seen standing still with nothing about it on its way. In any doubt it is a stop,
 * which changes nothing on a clock that stands already, while a wrong start runs it.
 */
export function nextClockPress(
  desk: Desk,
  game: Game,
  isRunning: boolean,
): ClockPress["kind"] {
  return isRunning ||
    desk.isStartTooSoon ||
    unseenClockPress(desk, game) !== undefined
    ? "pauseClock"
    : "startClock";
}

/** Whether the clock runs, or is about to, with no stop on its way. */
export function isLeftRunning(
  desk: Desk,
  game: Game,
  isRunning: boolean,
): boolean {
  const unseen = unseenClockPress(desk, game);
  return unseen === "startClock" || (isRunning && unseen === undefined);
}

/**
 * The last clock press on its way that the game shown does not hold yet. The stream can bring an
 * entry before its answer comes, and what is seen already is not counted again.
 */
export function unseenClockPress(
  { pending }: Desk,
  { entryIds }: Game,
): ClockPress["kind"] | undefined {
  return pending
    .filter(({ entryId }) => !entryIds.includes(entryId))
    .map(({ asked }) => asked.kind)
    .findLast((kind) => kind === "startClock" || kind === "pauseClock");
}

/** What failed alike, told in one sentence. */
export type FailedGroup = {
  readonly kind:
    /** A start given up on was recorded after all, and runs the clock. */
    "startedLate" | "unanswered" | "notRecorded" | "refused" | "changed";
  readonly failures: readonly Failure[];
};

export type DeskNotice =
  /** At least one group: every failure is told at once, so none waits behind another. */
  | {
      readonly kind: "failed";
      readonly groups: readonly FailedGroup[];
      /** Why a press since then was not taken: a failure must not hide that. */
      readonly blocked: BlockedReason | undefined;
    }
  | { readonly kind: "clockInterrupted" }
  | NonNullable<Desk["last"]>;

/**
 * What the scorekeeper is told now. A failure stays until it is dismissed, so a quick next
 * press never hides it; one that turns out to be recorded goes by itself.
 */
export function deskNotice(desk: Desk, live: LiveGame): DeskNotice | undefined {
  const groups = (
    ["startedLate", "unanswered", "notRecorded", "changed", "refused"] as const
  )
    .map((kind) => ({
      kind,
      failures: desk.failures.filter(
        (failure) => verdict(failure, live) === kind,
      ),
    }))
    .filter(({ failures }) => failures.length > 0);
  if (groups.length > 0) {
    return {
      kind: "failed",
      groups,
      blocked: desk.last?.kind === "blocked" ? desk.last.reason : undefined,
    };
  }
  if (desk.last?.kind === "blocked") {
    return desk.last;
  }
  return isClockInterrupted(live.held?.game, desk.interruptionIds)
    ? { kind: "clockInterrupted" }
    : desk.last;
}

/**
 * Whether the time is still the backend's own guess: nobody has started or set the clock since. A
 * stop that came after it kept that guess.
 */
function isClockInterrupted(
  game: Game | undefined,
  interruptionIds: readonly string[],
): boolean {
  const last = game?.clockActions.findLast(
    ({ timer, action, entryId }) =>
      timer === "MAIN" &&
      (action !== "PAUSE" || interruptionIds.includes(entryId)),
  );
  return last !== undefined && interruptionIds.includes(last.entryId);
}

/** Whether the clock runs, and this entry is what started it. */
function isRunBy({ mainClock, clockActions }: Game, entryId: string): boolean {
  const last = clockActions.findLast(({ timer }) => timer === "MAIN");
  return mainClock.isRunning && last?.entryId === entryId;
}

function verdict(
  { entryId, reason, settledFromMs }: Failure,
  { held }: LiveGame,
): "recorded" | FailedGroup["kind"] {
  switch (reason) {
    case "refused":
    case "changed":
      return reason;
    case "signedOut":
    case "notSent":
      return "notRecorded";
    case "unanswered":
      if (held?.game.entryIds.includes(entryId) === true) {
        return isRunBy(held.game, entryId) ? "startedLate" : "recorded";
      }
      return held !== undefined && held.receivedAtMs > settledFromMs
        ? "notRecorded"
        : "unanswered";
  }
}
