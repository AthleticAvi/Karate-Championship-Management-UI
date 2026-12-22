import { emptyDesk } from "../business/desk.ts";
import {
  recordActions,
  type RecordActionsPorts,
  type RecordingTimes,
} from "../business/recordActions.ts";
import { createStore, type ReadableStore } from "../data/store.ts";
import type { ApiClient } from "../gateways/apiClient.ts";
import { getScoredGame, recordAction } from "../gateways/gameActions.ts";
import { createGameChooser } from "../gateways/chosenGame.ts";
import type {
  ControlScoring,
  OpenDisplay,
  ScoredBout,
} from "../screens/control/scoring/ports.ts";
import { openLiveGame } from "./liveGame.ts";

const timing: RecordingTimes = {
  giveUpAfterMs: 6000,
  retryPauseMs: 300,
  impatientAfterMs: 1000,
  reactionMs: 500,
  // The backend's own limit on one datastore operation, datastore.operation-timeout.
  lateLandingMs: 10_000,
};

/** What the control window scores a bout with, wired to the signed-in user's client. */
export function createControlScoring(
  client: ApiClient,
  chosenBout: ReadableStore<string | undefined>,
): ControlScoring {
  return {
    bout: createScoredBout({
      chosenBout,
      openBout: (boutId) => openScoredBout(client, boutId),
      showOnDisplay: createGameChooser(),
    }),
    openDisplay: createDisplayOpener((url, target, features) =>
      window.open(url, target, features),
    ),
  };
}

/** Opens one display window, and brings that one forward from then on. */
export function createDisplayOpener(open: typeof window.open): OpenDisplay {
  let opened: Window | null = null;
  return () => {
    if (opened === null || opened.closed) {
      opened = open("/display", "display", "popup");
    } else {
      opened.focus();
    }
    return opened !== null;
  };
}

export type ScoredBoutPorts = {
  readonly chosenBout: ReadableStore<string | undefined>;
  readonly openBout: (boutId: string) => OpenedBout;
  /** Tells the display which game to show. */
  readonly showOnDisplay: (boutId: string) => void;
};

export type OpenedBout = ScoredBout & { readonly close: () => void };

/**
 * The bout being scored: open from the moment it is chosen until another is, whatever the control
 * window shows meanwhile, so a sign-in or a look at another view loses nothing of it.
 */
export function createScoredBout({
  chosenBout,
  openBout,
  showOnDisplay,
}: ScoredBoutPorts): ReadableStore<ScoredBout | undefined> {
  const { subscribe, getSnapshot, set } = createStore<OpenedBout | undefined>(
    undefined,
  );
  const follow = () => {
    const boutId = chosenBout.getSnapshot();
    const previous = getSnapshot();
    if (previous?.boutId === boutId) {
      return;
    }
    set(boutId === undefined ? undefined : openBout(boutId));
    previous?.close();
    if (boutId !== undefined) {
      showOnDisplay(boutId);
    }
  };
  chosenBout.subscribe(follow);
  follow();
  return { subscribe, getSnapshot };
}

/** Follows the bout as the scorekeeper may see it, and records what they do on it. */
export function openScoredBout(client: ApiClient, boutId: string): OpenedBout {
  const desk = createStore(emptyDesk);
  const { game, mainClock, hold, reload, close } = openLiveGame(
    client,
    boutId,
    async (id, signal) => {
      const { interruptionIds, ...lookup } = await getScoredGame(
        client,
        id,
        signal,
      );
      recorder.noteInterruptions(interruptionIds);
      return lookup;
    },
  );
  const ports: RecordActionsPorts = {
    send: (action, entryId, signal) =>
      recordAction(client, boutId, action, entryId, signal),
    read: () => {
      const held = game.getSnapshot().held;
      const clock = mainClock.getSnapshot();
      return held === undefined || clock === undefined
        ? undefined
        : { game: held.game, clock };
    },
    hold,
    reload,
    desk,
    newId: () => crypto.randomUUID(),
    nowMs: () => performance.now(),
    giveUp: (afterMs) => AbortSignal.timeout(afterMs),
    timing,
    wait: (delayMs) =>
      new Promise((resolve) => {
        setTimeout(resolve, delayMs);
      }),
    reportError: (error) => {
      console.error(error);
    },
  };
  const recorder = recordActions(ports);
  // Closed with the bout: the clock stops telling.
  mainClock.subscribe(() => {
    const clock = mainClock.getSnapshot();
    if (clock !== undefined) {
      recorder.noteClock(clock);
    }
  });
  // Only the scorekeeper's view tells a stop the backend made itself after it was down, and it can
  // make it just after this window has loaded the game.
  let lastActionId: string | undefined;
  const unsubscribe = game.subscribe(() => {
    const { latestAction } = game.getSnapshot();
    if (
      latestAction?.kind === "CLOCK_ACTION" &&
      latestAction.entryId !== lastActionId
    ) {
      lastActionId = latestAction.entryId;
      reload();
    }
  });
  return {
    boutId,
    game,
    mainClock,
    reload,
    desk,
    press: recorder.press,
    record: recorder.record,
    settled: recorder.settled,
    block: recorder.block,
    leave: recorder.leave,
    dismiss: recorder.dismiss,
    close: () => {
      unsubscribe();
      close();
    },
  };
}
