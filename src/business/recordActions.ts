import {
  decide,
  isSamePress,
  type AbsoluteAction,
  type BlockedReason,
  type BoutAction,
  type Decision,
  type Press,
} from "./boutAction.ts";
import type { Asked, Desk, FailureReason, Warning } from "./desk.ts";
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
  /** The backend stopped the clock itself in these clock actions. */
  readonly noteInterruptions: (entryIds: readonly string[]) => void;
};

type Queued = {
  readonly entryId: string;
  readonly asked: Press | AbsoluteAction;
  readonly pressedAtMs: number;
  readonly decide: () => Decision;
};

export function recordActions(ports: RecordActionsPorts): ActionRecorder {
  const { desk } = ports;
  let queue: readonly Queued[] = [];
  let working = Promise.resolve();

  function update(change: Partial<Desk>): void {
    desk.set({ ...desk.getSnapshot(), ...change });
  }

  function block(reason: BlockedReason): void {
    update({ last: { kind: "blocked", reason } });
  }

  function setQueue(next: readonly Queued[]): void {
    queue = next;
    update({ pending: next.map(({ asked }) => asked) });
  }

  function add(queued: Queued): void {
    const isIdle = queue.length === 0;
    setQueue([...queue, queued]);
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
        // The rest would most likely fail alike, much later than they were pressed.
        fail(queue.slice(1), "notSent");
        setQueue([]);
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
    const leftMs =
      queued.pressedAtMs + ports.timing.giveUpAfterMs - ports.nowMs();
    if (leftMs <= 0) {
      return failed(queued.entryId, action, "notSent");
    }
    const answer = await send(action, queued.entryId, leftMs);
    switch (answer?.kind) {
      case "recorded":
        ports.hold(answer.game);
        update({
          last: {
            kind: "recorded",
            action,
            // The entry waited its turn while the clock ran on. It keeps the time of the press, so
            // there is nothing to look at.
            warnings: answer.warnings.filter(
              (warning) => warning !== "CLOCK_REMAINING_OUT_OF_TOLERANCE",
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
    while (!signal.aborted) {
      try {
        return await ports.send(action, entryId, signal);
      } catch (error) {
        ports.reportError(error);
        await ports.wait(ports.timing.retryPauseMs);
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
    update({
      failures: [
        ...desk.getSnapshot().failures,
        ...all.map(({ entryId, asked }) => ({
          entryId,
          asked,
          reason,
          settledFromMs,
        })),
      ],
    });
  }

  return {
    press: (press) => {
      const shown = ports.read();
      if (shown === undefined) {
        block("loading");
        return;
      }
      const pressedAtMs = ports.nowMs();
      if (
        queue.some(
          (earlier) =>
            isPress(earlier.asked) &&
            isSamePress(earlier.asked, press) &&
            pressedAtMs - earlier.pressedAtMs > ports.timing.impatientAfterMs,
        )
      ) {
        block("stillRecording");
        return;
      }
      const clock = queue.reduce(clockAfter, shown.clock);
      add({
        entryId: ports.newId(),
        asked: press,
        pressedAtMs,
        decide: () => decide(press, (ports.read() ?? shown).game, clock),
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
    noteInterruptions: (entryIds) => {
      // Added to those known: a slower, older read may not hold the latest one yet.
      update({
        interruptionIds: [
          ...new Set([...desk.getSnapshot().interruptionIds, ...entryIds]),
        ],
      });
    },
  };
}

function isPress(asked: Press | AbsoluteAction): asked is Press {
  return (
    asked.kind !== "setTime" && asked.kind !== "end" && asked.kind !== "void"
  );
}

/** The clock as it will stand once this is recorded, for a press made before the answer. */
function clockAfter(clock: MainClock, { asked }: Queued): MainClock {
  switch (asked.kind) {
    case "clock":
      return { ...clock, isRunning: !clock.isRunning && !clock.isTimeUp };
    case "setTime":
      return {
        remainingMs: asked.remainingMs,
        isRunning: false,
        isTimeUp: false,
      };
    case "score":
    case "nextPenalty":
    case "previousPenalty":
    case "senshu":
    case "undo":
    case "cancel":
    case "end":
    case "void":
      return clock;
  }
}
