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
  /** Aborts once an action has been tried for long enough. */
  readonly giveUp: () => AbortSignal;
  /**
   * How long a press may wait before the same one again is impatience, not a second one meant: the
   * bout keeps its pace while the backend answers in its usual time.
   */
  readonly impatientAfterMs: number;
  /** Resolves when the next try is due. */
  readonly pause: () => Promise<void>;
  readonly reportError: (error: unknown) => void;
};

export type ActionRecorder = {
  readonly press: (press: Press) => void;
  readonly record: (action: AbsoluteAction) => void;
  /** Resolves once nothing is being recorded, so the game held is the one everything led to. */
  readonly settled: () => Promise<void>;
  /** Says why something the screen offered was not done. */
  readonly block: (reason: BlockedReason) => void;
  readonly dismiss: (entryIds: readonly string[]) => void;
  /** The backend stopped the clock itself in these clock actions. */
  readonly noteInterruptions: (entryIds: readonly string[]) => void;
};

type Queued = {
  readonly entryId: string;
  readonly asked: Press | AbsoluteAction;
  readonly pressedAtMs: number;
  /** What the clock showed at the press, or will show once those before it are recorded. */
  readonly clock: MainClock | undefined;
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
      if (failure === "unanswered" || failure === "signedOut") {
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
    const answer = await send(action, queued.entryId);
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
  ): Promise<RecordAnswer | undefined> {
    const signal = ports.giveUp();
    while (!signal.aborted) {
      try {
        return await ports.send(action, entryId, signal);
      } catch (error) {
        ports.reportError(error);
        await ports.pause();
      }
    }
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
    const atMs = ports.nowMs();
    update({
      failures: [
        ...desk.getSnapshot().failures,
        ...all.map(({ entryId, asked }) => ({ entryId, asked, reason, atMs })),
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
      const same = queue.filter(
        ({ asked }) => isPress(asked) && isSamePress(asked, press),
      );
      if (
        same.some(
          (earlier) =>
            pressedAtMs - earlier.pressedAtMs > ports.impatientAfterMs,
        )
      ) {
        block("stillRecording");
        return;
      }
      // Two quick presses are a start and a stop, though the screen still shows the clock at rest.
      const earlier = press.kind === "clock" ? same.at(-1)?.clock : undefined;
      const clock =
        earlier === undefined
          ? shown.clock
          : { ...shown.clock, isRunning: !earlier.isRunning };
      add({
        entryId: ports.newId(),
        asked: press,
        pressedAtMs,
        clock,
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
        clock: undefined,
        decide: () => ({ kind: "act", action }),
      });
    },
    settled: () => working,
    block,
    dismiss: (entryIds) => {
      update({
        failures: desk
          .getSnapshot()
          .failures.filter(({ entryId }) => !entryIds.includes(entryId)),
      });
    },
    noteInterruptions: (entryIds) => {
      update({ interruptionIds: entryIds });
    },
  };
}

function isPress(asked: Press | AbsoluteAction): asked is Press {
  return (
    asked.kind !== "setTime" && asked.kind !== "end" && asked.kind !== "void"
  );
}
