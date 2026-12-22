import {
  boutLog,
  highestPenalty,
  nextPenalty,
  undoTarget,
  type EntryContent,
  type LogEntry,
} from "./boutLog.ts";
import type { Game, Result, Score, SideName } from "./game.ts";
import type { MainClock } from "./mainClock.ts";

// What the scorekeeper does, from the button or key pressed to the action sent to the backend.

/** What a button or a key asks for. What it comes to depends on where the bout stands. */
export type Press =
  | { readonly kind: "clock" }
  | {
      readonly kind: "score";
      readonly side: SideName;
      readonly level: Score["level"];
    }
  | {
      readonly kind: "nextPenalty" | "previousPenalty" | "senshu";
      readonly side: SideName;
    }
  /** Takes back the newest entry that stands: of one side, or of the bout. */
  | { readonly kind: "undo"; readonly side?: SideName }
  | { readonly kind: "cancel"; readonly entryId: string }
  | { readonly kind: "addTime"; readonly amountMs: number };

/** A press on the clock, as what the person asked for at that moment: never worked out later. */
export type ClockPress = { readonly kind: "startClock" | "pauseClock" };

/** A press that says all of what is meant, so it can wait its turn without turning into another. */
export type MeantPress =
  Exclude<Press, { readonly kind: "clock" }> | ClockPress;

/** One write to the backend. */
export type BoutAction =
  | {
      readonly kind: "addTime";
      readonly timeShownMs: number;
      readonly amountMs: number;
    }
  | {
      readonly kind: "startClock" | "pauseClock";
      readonly timeShownMs: number;
    }
  | {
      readonly kind: "record";
      readonly content: EntryContent;
      readonly clockRemainingMs: number;
    }
  | { readonly kind: "cancel"; readonly target: LogEntry }
  | AbsoluteAction;

/** Sets a value, so it holds only against the version it was chosen on. */
export type AbsoluteAction = { readonly expectedVersion: number } & (
  | {
      readonly kind: "setTime";
      readonly timeShownMs: number;
      readonly remainingMs: number;
    }
  | {
      readonly kind: "end";
      readonly timeShownMs: number;
      readonly result: Result;
    }
  /** Closes the bout without a result, such as one that was abandoned. */
  | { readonly kind: "void"; readonly reason: string }
  /** Takes the result back, and its approval first, so the bout stands as before it was ended. */
  | {
      readonly kind: "reopen";
      readonly reason: string;
      readonly isApproved: boolean;
    }
);

/** Why nothing was sent. */
export type BlockedReason =
  | "loading"
  | "boutOver"
  | "timeUp"
  | "timeUnconfirmed"
  | "clockRunning"
  | "stillRecording"
  | "alreadyStopped"
  | "doubleClick"
  | "senshuHeld"
  | "noNextPenalty"
  | "noPenalty"
  | "nothingToUndo"
  | "displayBlocked";

export type Decision =
  | { readonly kind: "act"; readonly action: BoutAction }
  | { readonly kind: "blocked"; readonly reason: BlockedReason };

/** What the press comes to on this game. `clock` is what the screen showed at the press. */
export function decide(
  press: MeantPress,
  game: Game,
  clock: MainClock,
): Decision {
  if (isOver(game)) {
    return blocked("boutOver");
  }
  const record = (content: EntryContent) =>
    act({ kind: "record", content, clockRemainingMs: clock.remainingMs });
  switch (press.kind) {
    case "startClock":
    case "pauseClock":
      // Nothing left to stop, and a start would run nothing. The backend warns of such a start only
      // from a second after zero: sooner, it records it without a word.
      return clock.isTimeUp
        ? blocked("timeUp")
        : act({ kind: press.kind, timeShownMs: clock.remainingMs });
    case "score":
      return record({ kind: "score", side: press.side, level: press.level });
    case "nextPenalty": {
      const level = nextPenalty(game, press.side);
      return level === undefined
        ? blocked("noNextPenalty")
        : record({ kind: "penalty", side: press.side, level });
    }
    case "previousPenalty":
      return cancel(highestPenalty(game, press.side), "noPenalty");
    case "senshu": {
      const holder = senshuHolder(game);
      // The backend refuses an award while the other side holds it.
      return holder !== undefined && holder !== press.side
        ? blocked("senshuHeld")
        : record({
            kind: "senshu",
            side: press.side,
            change: holder === undefined ? "AWARDED" : "WITHDRAWN",
          });
    }
    case "undo":
      return cancel(undoTarget(game, press.side), "nothingToUndo");
    // Whether the clock runs or not, and after zero too: the backend then takes the bout up again.
    case "addTime":
      return act({
        kind: "addTime",
        timeShownMs: clock.remainingMs,
        amountMs: press.amountMs,
      });
    case "cancel":
      return cancel(
        boutLog(game).find(
          ({ entryId, isCancelled }) =>
            entryId === press.entryId && !isCancelled,
        ),
        "nothingToUndo",
      );
  }
}

/** Approved or voided: the backend records nothing more on it. */
export function isOver({ status }: Game): boolean {
  return status === "APPROVED" || status === "VOIDED";
}

/** With a result standing, approved or not: the backend never reopens a voided bout. */
export function canReopen({ status }: Game): boolean {
  return status === "APPROVED" || status === "DECIDED";
}

/** Why the time cannot be set, nor the bout ended, at this moment. */
export function whyNotSettled(
  game: Game,
  isRunning: boolean,
): BlockedReason | undefined {
  if (isOver(game)) {
    return "boutOver";
  }
  return isRunning ? "clockRunning" : undefined;
}

export function isSamePress(
  one: Press | MeantPress,
  other: Press | MeantPress,
): boolean {
  switch (one.kind) {
    case "clock":
    case "startClock":
    case "pauseClock":
      return other.kind === one.kind;
    case "undo":
      // One of the whole bout may take back the very entry that one of a side does.
      return (
        other.kind === "undo" &&
        (one.side === undefined ||
          other.side === undefined ||
          other.side === one.side)
      );
    case "addTime":
      return other.kind === "addTime" && other.amountMs === one.amountMs;
    case "score":
      return (
        other.kind === "score" &&
        other.side === one.side &&
        other.level === one.level
      );
    case "nextPenalty":
    case "previousPenalty":
    case "senshu":
      return other.kind === one.kind && other.side === one.side;
    case "cancel":
      return other.kind === "cancel" && other.entryId === one.entryId;
  }
}

function senshuHolder({ aka, ao }: Game): SideName | undefined {
  if (aka.hasSenshu) {
    return "AKA";
  }
  return ao.hasSenshu ? "AO" : undefined;
}

function cancel(
  target: LogEntry | undefined,
  whenNone: BlockedReason,
): Decision {
  return target === undefined
    ? blocked(whenNone)
    : act({ kind: "cancel", target });
}

function act(action: BoutAction): Decision {
  return { kind: "act", action };
}

function blocked(reason: BlockedReason): Decision {
  return { kind: "blocked", reason };
}
