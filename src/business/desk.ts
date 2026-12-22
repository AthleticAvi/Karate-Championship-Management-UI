import {
  canReopen,
  isOver,
  type AbsoluteAction,
  type BlockedReason,
  type BoutAction,
  type ClockPress,
  type MeantPress,
} from "./boutAction.ts";
import type { Game, Result } from "./game.ts";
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
  /**
   * A press on the clock, or time added to it, that an interruption overtook. Doing it again would act
   * on a time that may be wrong, so the time comes first, and once that is set the press has nothing
   * left to do.
   */
  readonly isTimeFirst: boolean;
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
    unseenClockPress(desk, game) !== undefined ||
    mayRunAgain(desk, game)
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

/**
 * Whether a clock that ran out here may run again unseen. The backend keeps one running for a moment
 * past zero, so time added then runs at once, and it is on its way or had no answer. Asked only of a
 * clock seen standing.
 */
export function mayRunAgain({ pending, failures }: Desk, game: Game): boolean {
  const isAtZero = game.status === "TIME_UP" || game.mainClock.isRunning;
  return (
    isAtZero &&
    [
      ...pending,
      ...failures.filter(({ reason }) => reason === "unanswered"),
    ].some(
      ({ asked, entryId }) =>
        asked.kind === "addTime" && !game.entryIds.includes(entryId),
    )
  );
}

/** What failed alike, told in one sentence. */
export type FailedGroup = {
  readonly kind:
    /** A start given up on was recorded after all, and runs the clock. */
    | "startedLate"
    | "unanswered"
    | "notRecorded"
    /** Not recorded, and not to be done again: see `isTimeFirst`. */
    | "timeFirst"
    | "changed"
    | "refused";
  readonly failures: readonly Failure[];
};

export type DeskMessage =
  | FailedGroup
  | { readonly kind: "clockInterrupted" }
  /** The rules point to a result already, and the clock still runs. */
  | {
      readonly kind: "resultWhileRunning";
      readonly result: Result;
      readonly leadPoints: number;
    }
  /** The same once it stands still, which gives way to all there is to look at. */
  | { readonly kind: "resultSuggested"; readonly result: Result }
  | NonNullable<Desk["last"]>;

/**
 * What the scorekeeper is told now, the one that protects the result first: a clock that runs
 * unasked, a time that may be wrong, what became of the last press, what failed, then a clock to
 * stop for a result. None hides another. A result to end the bout with gives way to all of them but
 * the last press, and a press recorded with nothing to add to that too.
 *
 * A failure stays until it is dismissed, so a quick next press never hides it; one that turns out
 * to be recorded goes by itself.
 */
export function deskMessages(
  desk: Desk,
  live: LiveGame,
): readonly DeskMessage[] {
  const { last } = desk;
  const failed = (kind: FailedGroup["kind"]): readonly FailedGroup[] => {
    const failures = desk.failures.filter(
      (failure) => verdict(failure, live) === kind,
    );
    return failures.length > 0 ? [{ kind, failures }] : [];
  };
  const toLookAt: readonly DeskMessage[] = [
    ...failed("startedLate"),
    ...(isClockInterrupted(desk, live.held?.game)
      ? [{ kind: "clockInterrupted" } as const]
      : []),
    ...(last !== undefined && needsLook(last) ? [last] : []),
    ...failed("unanswered"),
    ...failed("notRecorded"),
    ...failed("timeFirst"),
    ...failed("changed"),
    ...failed("refused"),
    ...resultWhileRunning(live.held?.game),
  ];
  const result = resultToEndWith(live.held?.game);
  const suggested: readonly DeskMessage[] =
    result === undefined ? [] : [{ kind: "resultSuggested", result }];
  if (toLookAt.length > 0) {
    // The last press stays told until the next one, and nothing hides it: the result comes after it.
    return toLookAt.every((message) => message === last)
      ? [...toLookAt, ...suggested]
      : toLookAt;
  }
  // A bout reopened to be corrected comes with what to do first, and with its old suggestion.
  const isReopened = last?.kind === "recorded" && last.action.kind === "reopen";
  if (suggested.length > 0 && !isReopened) {
    return suggested;
  }
  return last === undefined ? [] : [last];
}

/** The backend suggests, and only the officials stop the clock and end the bout. */
function resultWhileRunning(game: Game | undefined): readonly DeskMessage[] {
  return game?.suggestedResult !== undefined &&
    game.status === "FIGHTING" &&
    game.mainClock.isRunning
    ? [
        {
          kind: "resultWhileRunning",
          result: game.suggestedResult,
          leadPoints: Math.abs(game.aka.total - game.ao.total),
        },
      ]
    : [];
}

/** The result suggested for a bout that has none yet, with the clock at rest. */
function resultToEndWith(game: Game | undefined): Result | undefined {
  return game === undefined ||
    game.mainClock.isRunning ||
    isOver(game) ||
    canReopen(game)
    ? undefined
    : game.suggestedResult;
}

/** Whether the message asks for something, and does not only say that all is well. */
export function needsLook(message: DeskMessage): boolean {
  return message.kind === "recorded"
    ? message.warnings.length > 0
    : message.kind !== "resultSuggested";
}

/**
 * Whether the time is still the backend's own guess, from before it stopped with the clock running:
 * nobody has set it since. Neither a stop nor a start, such as one that landed late, makes it right.
 */
export function isClockInterrupted(
  { interruptionIds }: Desk,
  game: Game | undefined,
): boolean {
  if (game === undefined || isOver(game)) {
    return false;
  }
  const last = game.clockActions.findLast(
    ({ timer, action, entryId }) =>
      timer === "MAIN" &&
      (interruptionIds.includes(entryId) ||
        action === "SET_TIME" ||
        action === "RESTART" ||
        action === "TIME_UP"),
  );
  return last !== undefined && interruptionIds.includes(last.entryId);
}

/** Whether the clock runs, and this entry is what started it. Time added since leaves it so. */
function isRunBy({ mainClock, clockActions }: Game, entryId: string): boolean {
  const last = clockActions.findLast(
    ({ timer, action }) => timer === "MAIN" && action !== "ADD_TIME",
  );
  return mainClock.isRunning && last?.entryId === entryId;
}

function verdict(
  { entryId, reason, settledFromMs, isTimeFirst }: Failure,
  { held }: LiveGame,
): "recorded" | FailedGroup["kind"] {
  const notRecorded = isTimeFirst ? "timeFirst" : "notRecorded";
  switch (reason) {
    case "refused":
    case "changed":
      return reason;
    case "signedOut":
    case "notSent":
      return notRecorded;
    case "unanswered":
      if (held?.game.entryIds.includes(entryId) === true) {
        return isRunBy(held.game, entryId) ? "startedLate" : "recorded";
      }
      return held !== undefined && held.receivedAtMs > settledFromMs
        ? notRecorded
        : "unanswered";
  }
}
