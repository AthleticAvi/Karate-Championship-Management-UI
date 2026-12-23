import { expect, test } from "vitest";
import type { BoutAction, Press } from "./boutAction.ts";
import { deskMessages, emptyDesk, nextClockPress, type Desk } from "./desk.ts";
import type { Game } from "./game.ts";
import { aGame, aScoreEntry, aSide } from "./gameFixture.ts";
import { applyEvent, unloadedGame, type LiveGameEvent } from "./liveGame.ts";
import { readMainClock } from "./mainClock.ts";
import { recordActions } from "./recordActions.ts";

// Random bouts: presses at any moment, over a network that delays, reorders and loses what it
// carries. A failure names its seed, and the same seed plays the same bout again.

const seeds = [...Array(400).keys()];
const pressesPerBout = 14;

const clockActionNames: Partial<
  Record<BoutAction["kind"], "START" | "ADD_TIME">
> = { startClock: "START", addTime: "ADD_TIME" };

/** Mulberry32, a small generator of repeatable numbers from 0 up to 1. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Time that passes only when told to, with every promise settled between two tasks. */
function openTimeline() {
  let tasks: readonly {
    readonly atMs: number;
    readonly run: () => void;
  }[] = [];
  const now = { ms: 0 };
  return {
    nowMs: () => now.ms,
    after: (delayMs: number, run: () => void) => {
      tasks = [...tasks, { atMs: now.ms + delayMs, run }];
    },
    runAll: async () => {
      while (tasks.length > 0) {
        const atMs = Math.min(...tasks.map((task) => task.atMs));
        const next = tasks.findIndex((each) => each.atMs === atMs);
        const task = tasks[next];
        tasks = tasks.toSpliced(next, 1);
        now.ms = atMs;
        task?.run();
        for (let turn = 0; turn < 20; turn += 1) {
          await Promise.resolve();
        }
      }
    },
  };
}

type Pressed = {
  readonly isClock: boolean;
  /** What the button said. */
  readonly label: string;
  /**
   * What a person at the desk can only mean, told from what they saw and did and not by asking the
   * code: a stop while the clock is seen running, was until just now, or is about to by their start.
   */
  readonly mustStop: boolean;
  /** The id it was taken with, or why it was not. */
  readonly became: string;
};

async function playBout(seed: number, lossRate: number) {
  const random = randomFrom(seed);
  const timeline = openTimeline();
  const { nowMs, after } = timeline;
  const upTo = (maxMs: number) => random() * maxMs;
  // Mostly the usual tenth of a second, now and then up to three.
  const networkMs = () => upTo(random() < 0.6 ? 150 : 3000);

  // The backend: it records an id once, and each change goes out on a stream that keeps the order.
  let stored = aGame({ mainClock: { isRunning: false, remainingMs: 600_000 } });
  let clockSinceMs = 0;
  let streamedMs = 0;
  let allAddedMs = 0;
  const recordedKinds = new Map<string, string>();
  const read = (): Game => ({
    ...stored,
    serverTimeMs: nowMs(),
    mainClock: {
      ...stored.mainClock,
      remainingMs:
        stored.mainClock.remainingMs -
        (stored.mainClock.isRunning ? nowMs() - clockSinceMs : 0),
    },
  });
  const land = ({ kind, ...action }: BoutAction, entryId: string) => {
    if (recordedKinds.has(entryId)) {
      return;
    }
    recordedKinds.set(entryId, kind);
    const { mainClock } = read();
    clockSinceMs = nowMs();
    const isRunning =
      kind === "record" || kind === "addTime"
        ? mainClock.isRunning
        : kind === "startClock";
    const addedMs = "amountMs" in action ? action.amountMs : 0;
    allAddedMs += addedMs;
    const version = stored.version + 1;
    stored = {
      ...stored,
      version,
      mainClock: { remainingMs: mainClock.remainingMs + addedMs, isRunning },
      clockActions:
        kind === "record"
          ? stored.clockActions
          : [
              ...stored.clockActions,
              {
                entryId,
                timer: "MAIN",
                action: clockActionNames[kind] ?? "PAUSE",
              },
            ],
      entryIds: [...stored.entryIds, entryId],
      ao:
        kind === "record"
          ? aSide({ scores: [...stored.ao.scores, aScoreEntry(version)] })
          : stored.ao,
    };
    const game = read();
    streamedMs = Math.max(streamedMs, nowMs() + networkMs());
    after(streamedMs - nowMs(), () => {
      show({
        kind: "changed",
        change: { game, action: undefined },
        receivedAtMs: nowMs(),
      });
    });
  };

  // The control window.
  let live = unloadedGame;
  let seenRunning = false;
  let seenToStopAtMs = -Infinity;
  let ownStartId: string | undefined;
  let desk: Desk = emptyDesk;
  const show = (event: LiveGameEvent) => {
    live = applyEvent(live, event);
    const clock = readMainClock(live, nowMs());
    if (seenRunning && clock?.isRunning === false) {
      seenToStopAtMs = nowMs();
    }
    seenRunning = clock?.isRunning === true;
    if (clock !== undefined) {
      recorder.noteClock(clock);
    }
  };
  const hold = (game: Game) => {
    show({ kind: "loaded", game, receivedAtMs: nowMs() });
  };
  const isRunning = () => readMainClock(live, nowMs())?.isRunning === true;
  let ids = 0;
  const recorder = recordActions({
    send: (action, entryId, signal) =>
      new Promise((resolve, reject) => {
        const lose = () => {
          reject(new Error("No answer"));
        };
        signal.addEventListener("abort", lose);
        if (random() < lossRate) {
          after(networkMs(), lose);
          return;
        }
        after(networkMs(), () => {
          land(action, entryId);
          const game = read();
          const isLost = random() < lossRate;
          after(networkMs(), () => {
            if (isLost) {
              lose();
            } else {
              resolve({ kind: "recorded", game, warnings: [] });
            }
          });
        });
      }),
    read: () => {
      const clock = readMainClock(live, nowMs());
      return live.held === undefined || clock === undefined
        ? undefined
        : { game: live.held.game, clock };
    },
    hold,
    reload: () => {
      after(networkMs(), () => {
        const game = read();
        after(networkMs(), () => {
          hold(game);
        });
      });
    },
    desk: {
      getSnapshot: () => desk,
      set: (next) => {
        desk = next;
      },
    },
    newId: () => {
      ids += 1;
      return `id-${String(ids)}`;
    },
    nowMs,
    giveUp: (afterMs) => {
      const deadline = new AbortController();
      after(afterMs, () => {
        deadline.abort();
      });
      return deadline.signal;
    },
    wait: (delayMs) =>
      new Promise((resolve) => {
        after(delayMs, resolve);
      }),
    timing: {
      giveUpAfterMs: 6000,
      retryPauseMs: 300,
      impatientAfterMs: 1000,
      reactionMs: 500,
      lateLandingMs: 10_000,
    },
    reportError: () => undefined,
  });
  hold(read());

  const pressed: Pressed[] = [];
  const press = (asked: Press) => {
    const label = nextClockPress(desk, live.held?.game ?? stored, isRunning());
    const isOwnStartComing =
      ownStartId !== undefined &&
      live.held?.game.entryIds.includes(ownStartId) === false &&
      !desk.failures.some(({ entryId }) => entryId === ownStartId);
    const mustStop =
      isRunning() || isOwnStartComing || nowMs() - seenToStopAtMs < 500;
    const idsBefore = ids;
    recorder.press(asked);
    if (asked.kind === "clock" && label === "startClock" && ids > idsBefore) {
      ownStartId = `id-${String(ids)}`;
    }
    pressed.push({
      isClock: asked.kind === "clock",
      label,
      mustStop,
      became:
        ids > idsBefore
          ? `id-${String(ids)}`
          : desk.last?.kind === "blocked"
            ? desk.last.reason
            : "lost without a word",
    });
  };
  let atMs = 0;
  for (let index = 0; index < pressesPerBout; index += 1) {
    atMs += upTo(random() < 0.5 ? 400 : 4000);
    const chance = random();
    const asked: Press =
      chance < 0.7
        ? { kind: "clock" }
        : chance < 0.85
          ? { kind: "score", side: "AO", level: "YUKO" }
          : { kind: "addTime", amountMs: 10_000 };
    after(atMs, () => {
      press(asked);
    });
  }
  await timeline.runAll();
  const isFailureTold = deskMessages(desk, live).some(
    (message) => "failures" in message,
  );
  return {
    pressed,
    recordedKinds,
    desk,
    stored,
    allAddedMs,
    isFailureTold,
    isShownRunning: isRunning(),
  };
}

test.each([
  { loses: "nothing", lossRate: 0 },
  { loses: "aQuarter", lossRate: 0.25 },
])(
  "press_randomBouts_networkLoses_$loses, theClockEndsAsLastMeantAndEveryPressIsAccountedFor",
  async ({ lossRate }) => {
    for (const seed of seeds) {
      const at = `seed ${String(seed)}`;
      const bout = await playBout(seed, lossRate);
      const { pressed, recordedKinds, desk, stored } = bout;
      const failedIds = desk.failures.map(({ entryId }) => entryId);
      const isTaken = ({ became }: Pressed) => became.startsWith("id-");

      // Each press is recorded, or named on screen as failed or not taken.
      pressed.forEach((each) => {
        expect(
          isTaken(each)
            ? recordedKinds.has(each.became) || failedIds.includes(each.became)
            : ["stillRecording", "alreadyStopped"].includes(each.became),
          `${at}: ${JSON.stringify(each)}`,
        ).toBe(true);
      });
      // What was recorded on the clock is what the button said, and only a stop is ever repeated.
      pressed
        .filter(({ isClock }) => isClock)
        .forEach((each) => {
          expect(each.label, at).toBe(
            isTaken(each)
              ? (recordedKinds.get(each.became) ?? each.label)
              : "pauseClock",
          );
          // On its own terms, without asking the code: no start where only a stop can be meant.
          if (each.mustStop) {
            expect(each.label, at).toBe("pauseClock");
          }
        });
      // The bout stands as last meant, or the screen says why not.
      const lastMeant = pressed.findLast(({ isClock }) => isClock)?.label;
      if (stored.mainClock.isRunning !== (lastMeant === "startClock")) {
        expect(bout.isFailureTold, at).toBe(true);
      }
      // Time is added once for each press recorded, however often it was sent.
      const added = pressed.filter(
        ({ became }) => recordedKinds.get(became) === "addTime",
      );
      expect(bout.allAddedMs, at).toBe(added.length * 10_000);
      expect(bout.isShownRunning, at).toBe(stored.mainClock.isRunning);
      expect(desk.pending, at).toEqual([]);
    }
  },
);
