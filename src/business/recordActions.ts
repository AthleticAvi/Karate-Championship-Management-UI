import {
  decide,
  isSamePress,
  type AbsoluteAction,
  type BlockedReason,
  type BoutAction,
  type ClockPress,
  type Decision,
  type MeantPress,
  type Press,
} from "./boutAction.ts";
import {
  isClockInterrupted,
  mayRunAgain,
  nextClockPress,
  unseenClockPress,
  type Asked,
  type Desk,
  type FailureReason,
  type Warning,
} from "./desk.ts";
import type { Game } from "./game.ts";
import type { MainClock } from "./mainClock.ts";

// Records what the scorekeeper does, one at a time and in the order pressed. Each press is decided
// against the game its predecessors left, and carries one id however often it is sent, which the
// backend records once: so nothing acts twice, and what did not act says so.

export type RecordAnswer =
  | {
      readonly kind: "recorded";
      readonly game: Game;
      readonly warnings: readonly Warning[];
    }
  /** The version it was chosen on is no longer the latest. */
  | { readonly kind: "changed"; readonly game: Game }
  | { readonly kind: "refused" | "signedOut" };

export type RecordingTimes = {
  /**
   * How long after the press an action may still be sent. Longer, and a clock could start when
   * nobody expects it any more.
   */
  readonly giveUpAfterMs: number;
  readonly retryPauseMs: number;
  /**
   * How long a press may wait before the same one again is impatience, not a second one meant: the
   * bout keeps its pace while the backend answers in its usual time.
   */
  readonly impatientAfterMs: number;
  /**
   * How long after the clock was seen to stop a press on it is still a stop: nobody sees it stand
   * still and means a start sooner.
   */
  readonly reactionMs: number;
  /** How long the backend may go on with a request this window no longer waits for. */
  readonly lateLandingMs: number;
};

export type RecordActionsPorts = {
  /** Rejects when no answer came: whether it was recorded is then unknown. */
  readonly send: (
    action: BoutAction,
    entryId: string,
    signal: AbortSignal,
  ) => Promise<RecordAnswer>;
  /** The game and the clock as the screen shows them now. */
  readonly read: () =>
    { readonly game: Game; readonly clock: MainClock } | undefined;
  readonly hold: (game: Game) => void;
  /** Reads the game again: what the screen shows was wrong, or may be. */
  readonly reload: () => void;
  readonly desk: {
    readonly getSnapshot: () => Desk;
    readonly set: (desk: Desk) => void;
  };
  readonly newId: () => string;
  /** The client's monotonic clock. */
  readonly nowMs: () => number;
  /** A signal that aborts after the time given. */
  readonly giveUp: (afterMs: number) => AbortSignal;
  readonly wait: (delayMs: number) => Promise<void>;
  readonly timing: RecordingTimes;
  readonly reportError: (error: unknown) => void;
};

export type ActionRecorder = {
  readonly press: (press: Press) => void;
  readonly record: (action: AbsoluteAction) => void;
  /** Resolves once nothing is being recorded, so the game held is the one everything led to. */
  readonly settled: () => Promise<void>;
  /** Says why something the screen offered was not done. */
  readonly block: (reason: BlockedReason) => void;
  /**
   * Leaves the bout, once nothing is being recorded on it. Stays, and says why, while the clock runs
   * or when what was on its way has just failed.
   */
  readonly leave: (go: () => void) => Promise<void>;
  readonly dismiss: (entryIds: readonly string[]) => void;
  /** The clock the screen shows has changed. */
  readonly noteClock: (clock: MainClock) => void;
  /** The backend stopped the clock itself in these clock actions. */
  readonly noteInterruptions: (entryIds: readonly string[]) => void;
};

type Queued = {
  readonly entryId: string;
  readonly asked: MeantPress | AbsoluteAction;
  readonly pressedAtMs: number;
  readonly decide: () => Decision;
};

export function recordActions(ports: RecordActionsPorts): ActionRecorder {
  const { desk } = ports;
  let queue: readonly Queued[] = [];
  let working = Promise.resolve();
  let wasRunning = false;
  let holdOffs = 0;

  function update(change: Partial<Desk>): void {
    desk.set({ ...desk.getSnapshot(), ...change });
  }

  function block(reason: BlockedReason): void {
    update({ last: { kind: "blocked", reason } });
  }

  /** Until the person can have seen what has just become of the clock, a press on it is a stop. */
  function holdOffStart(): void {
    holdOffs += 1;
    const latest = holdOffs;
    update({ isStartTooSoon: true });
    void ports.wait(ports.timing.reactionMs).then(() => {
      if (latest === holdOffs) {
        update({ isStartTooSoon: false });
      }
    });
  }

  function setQueue(next: readonly Queued[]): void {
    queue = next;
    update({ pending: next.map(({ entryId, asked }) => ({ entryId, asked })) });
  }

  function add(queued: Queued): void {
    const isIdle = queue.length === 0;
    // A stop goes before time that only waits to be added: the time left comes out the same.
    const at =
      queued.asked.kind === "pauseClock"
        ? queue.findLastIndex(
            ({ asked }, index) => index === 0 || asked.kind !== "addTime",
          ) + 1
        : queue.length;
    setQueue(queue.toSpliced(at, 0, queued));
    if (isIdle) {
      working = work(queued);
    }
  }

  async function work(first: Queued): Promise<void> {
    let next: Queued | undefined = first;
    while (next !== undefined) {
      const failure = await run(next);
      if (
        failure === "unanswered" ||
        failure === "signedOut" ||
        // What follows was pressed for the time that was to be set, or the bout that was to end.
        (failure !== undefined && !isPress(next.asked))
      ) {
        // The rest would most likely fail alike, much later than they were pressed. But a stop: what
        // had no answer may have started the clock, and a stop is never wrong.
        const { asked } = next;
        const isKept = (queued: Queued) =>
          queued.asked.kind === "pauseClock" &&
          failure === "unanswered" &&
          isPress(asked);
        const rest = queue.slice(1);
        fail(
          rest.filter((queued) => !isKept(queued)),
          "notSent",
        );
        setQueue(rest.filter(isKept));
      } else {
        setQueue(queue.slice(1));
      }
      next = queue[0];
    }
  }

  async function run(queued: Queued): Promise<FailureReason | undefined> {
    const decision = queued.decide();
    if (decision.kind === "blocked") {
      block(decision.reason);
      return undefined;
    }
    const { action } = decision;
    // Only a stop does no harm when it comes late, so its time counts from its turn.
    const fromMs =
      action.kind === "pauseClock" ? ports.nowMs() : queued.pressedAtMs;
    const leftMs = fromMs + ports.timing.giveUpAfterMs - ports.nowMs();
    if (leftMs <= 0) {
      return failed(queued.entryId, action, "notSent");
    }
    const answer = await send(action, queued.entryId, leftMs);
    switch (answer?.kind) {
      case "recorded":
        // A stop of a clock never seen running shows only here that it was recorded.
        if (
          action.kind === "pauseClock" &&
          ports.read()?.game.entryIds.includes(queued.entryId) !== true
        ) {
          holdOffStart();
        }
        ports.hold(answer.game);
        update({
          last: {
            kind: "recorded",
            action,
            // The entry waited its turn while the clock ran on. It keeps the time of the press, so
            // there is nothing to look at.
            warnings: answer.warnings.filter(
              (warning) =>
                warning !== "CLOCK_REMAINING_OUT_OF_TOLERANCE" &&
                // Time is added to what the backend has, whatever was shown.
                !(
                  action.kind === "addTime" &&
                  warning === "TIME_SHOWN_OUT_OF_TOLERANCE"
                ),
            ),
          },
        });
        return undefined;
      case "changed":
        ports.hold(answer.game);
        return failed(queued.entryId, action, "changed");
      case "refused":
      case "signedOut":
        return failed(queued.entryId, action, answer.kind);
      case undefined:
        return failed(queued.entryId, action, "unanswered");
    }
  }

  /** Sends until an answer comes, or undefined when it is time to give up. */
  async function send(
    action: BoutAction,
    entryId: string,
    leftMs: number,
  ): Promise<RecordAnswer | undefined> {
    const signal = ports.giveUp(leftMs);
    const isTimeOver = () => signal.aborted;
    while (!isTimeOver()) {
      try {
        return await ports.send(action, entryId, signal);
      } catch (error) {
        ports.reportError(error);
        // What waits behind it goes now, a stop above all.
        if (!isTimeOver()) {
          await ports.wait(ports.timing.retryPauseMs);
        }
      }
    }
    // The last request may still be at work over there: only a read after that can tell.
    void ports.wait(ports.timing.lateLandingMs).then(ports.reload);
    return undefined;
  }

  function failed(
    entryId: string,
    asked: Asked,
    reason: FailureReason,
  ): FailureReason {
    fail([{ entryId, asked }], reason);
    ports.reload();
    return reason;
  }

  function fail(
    all: readonly { readonly entryId: string; readonly asked: Asked }[],
    reason: FailureReason,
  ): void {
    const settledFromMs =
      ports.nowMs() +
      (reason === "unanswered" ? ports.timing.lateLandingMs : 0);
    if (all.some(({ asked }) => isClockPress(asked))) {
      holdOffStart();
    }
    const now = desk.getSnapshot();
    const { failures, last } = now;
    const isInterrupted = isClockInterrupted(now, ports.read()?.game);
    update({
      // Told until now, and no reason for this failure.
      last: last?.kind === "blocked" ? undefined : last,
      failures: [
        ...failures,
        ...all.map(({ entryId, asked }) => ({
          entryId,
          asked,
          reason,
          settledFromMs,
          isTimeFirst: isInterrupted && isOnTime(asked),
        })),
      ],
    });
  }

  /** Whether this only says again, out of impatience, what is on its way already. */
  function isImpatient(press: Exclude<Press, { kind: "clock" }>): boolean {
    return queue.some(
      ({ asked, pressedAtMs }) =>
        isPress(asked) &&
        isSamePress(asked, press) &&
        ports.nowMs() - pressedAtMs > ports.timing.impatientAfterMs,
    );
  }

  /** What a press on the clock means now, or why it is not one more. */
  function readClockPress(
    game: Game,
    isRunning: boolean,
  ): ClockPress | { readonly kind: "blocked"; readonly reason: BlockedReason } {
    const now = desk.getSnapshot();
    const kind = nextClockPress(now, game, isRunning);
    const unseen = unseenClockPress(now, game);
    if (kind === "pauseClock" && unseen === "pauseClock") {
      return { kind: "blocked", reason: "stillRecording" };
    }
    // A start with no answer may be running it by now, whatever is seen. So may time put back.
    const mayHaveStarted =
      mayRunAgain(now, game) ||
      now.failures.some(
        ({ asked, reason }) =>
          asked.kind === "startClock" && reason === "unanswered",
      );
    if (
      kind === "pauseClock" &&
      !isRunning &&
      unseen === undefined &&
      !mayHaveStarted
    ) {
      return { kind: "blocked", reason: "alreadyStopped" };
    }
    return { kind };
  }

  return {
    press: (press) => {
      const shown = ports.read();
      if (shown === undefined) {
        block("loading");
        return;
      }
      const meant =
        press.kind === "clock"
          ? readClockPress(shown.game, shown.clock.isRunning)
          : press;
      if (meant.kind === "blocked") {
        const { last } = desk.getSnapshot();
        // A stop recorded with a warning says more than that the clock has stopped.
        if (
          meant.reason !== "alreadyStopped" ||
          last?.kind !== "recorded" ||
          last.warnings.length === 0
        ) {
          block(meant.reason);
        }
        return;
      }
      if (press.kind !== "clock" && isImpatient(press)) {
        block("stillRecording");
        return;
      }
      const clock = clockShown(shown.clock, queue[0]?.asked);
      // Time on its way, which the clock shown does not count yet.
      const unseen = queue.filter(
        ({ entryId }) => !shown.game.entryIds.includes(entryId),
      );
      add({
        entryId: ports.newId(),
        asked: meant,
        pressedAtMs: ports.nowMs(),
        decide: () => {
          const { game } = ports.read() ?? shown;
          // A start, and time on top of one that may be wrong. A stop always goes.
          const now = desk.getSnapshot();
          if (
            (meant.kind === "startClock" || meant.kind === "addTime") &&
            isClockInterrupted(now, game)
          ) {
            return { kind: "blocked", reason: "timeUnconfirmed" };
          }
          const pressedOn = withTimeAdded(clock, unseen, game);
          return decide(
            meant,
            game,
            // At zero there is nothing left to stop, unless time added may have run it again.
            meant.kind === "pauseClock" && mayRunAgain(now, game)
              ? { ...pressedOn, isTimeUp: false }
              : pressedOn,
          );
        },
      });
    },
    record: (action) => {
      // Chosen on a version that what is on its way is about to change.
      if (queue.length > 0) {
        block("stillRecording");
        return;
      }
      add({
        entryId: ports.newId(),
        asked: action,
        pressedAtMs: ports.nowMs(),
        decide: () => ({ kind: "act", action }),
      });
    },
    settled: () => working,
    leave: async (go) => {
      const known = desk.getSnapshot().failures.length;
      await working;
      if (ports.read()?.clock.isRunning === true) {
        block("clockRunning");
      } else if (desk.getSnapshot().failures.length <= known) {
        go();
      }
    },
    block,
    dismiss: (entryIds) => {
      update({
        failures: desk
          .getSnapshot()
          .failures.filter(({ entryId }) => !entryIds.includes(entryId)),
      });
    },
    noteClock: ({ isRunning, isTimeUp }) => {
      const hasStopped = wasRunning && !isRunning && !isTimeUp;
      wasRunning = isRunning;
      if (hasStopped) {
        holdOffStart();
      }
    },
    noteInterruptions: (entryIds) => {
      const { interruptionIds, failures } = desk.getSnapshot();
      const added = entryIds.filter((id) => !interruptionIds.includes(id));
      if (added.length === 0) {
        return;
      }
      update({
        // Added to those known: a slower, older read may not hold the latest one yet.
        interruptionIds: [...interruptionIds, ...added],
        failures: failures.map((failure) =>
          isOnTime(failure.asked) ? { ...failure, isTimeFirst: true } : failure,
        ),
      });
    },
  };
}

function isClockPress({ kind }: Asked): boolean {
  return kind === "startClock" || kind === "pauseClock";
}

/** Whether it goes by the time on the clock, which an interruption may have made wrong. */
function isOnTime(asked: Asked): boolean {
  return isClockPress(asked) || asked.kind === "addTime";
}

function isPress(asked: MeantPress | AbsoluteAction): asked is MeantPress {
  return !("expectedVersion" in asked);
}

/** The clock a press is made on: as the screen shows it, or as set, once that is on its way. */
function clockShown(
  shown: MainClock,
  first: MeantPress | AbsoluteAction | undefined,
): MainClock {
  // Nothing absolute is taken behind something else, so a time on its way is the first.
  return first?.kind === "setTime"
    ? { remainingMs: first.remainingMs, isRunning: false, isTimeUp: false }
    : shown;
}

/** The clock with what was on its way to it at the press, once the game holds that. */
function withTimeAdded(
  clock: MainClock,
  unseen: readonly Queued[],
  { entryIds }: Game,
): MainClock {
  const addedMs = unseen
    .filter(({ entryId }) => entryIds.includes(entryId))
    .reduce(
      (sum, { asked }) => sum + (asked.kind === "addTime" ? asked.amountMs : 0),
      0,
    );
  return addedMs === 0
    ? clock
    : {
        ...clock,
        remainingMs: clock.remainingMs + addedMs,
        isTimeUp: false,
      };
}
