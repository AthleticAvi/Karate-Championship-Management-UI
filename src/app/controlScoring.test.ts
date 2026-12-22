import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createChosenBoutStore } from "../data/chosenBoutStore.ts";
import { createApiClient } from "../gateways/apiClient.ts";
import {
  aFullGameView,
  aGameView,
  FakeEventSource,
} from "../gateways/gameViewFixture.ts";
import {
  createControlScoring,
  createDisplayOpener,
  createScoredBout,
  openScoredBout,
  type OpenedBout,
} from "./controlScoring.ts";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  FakeEventSource.opened.length = 0;
  vi.stubGlobal("EventSource", FakeEventSource);
  vi.spyOn(console, "error").mockReturnValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("createScoredBout_choosingAnotherAndNone_opensAndClosesOneAtATime", () => {
  const log: string[] = [];
  const chosenBout = createChosenBoutStore();
  const scored = createScoredBout({
    chosenBout,
    openBout: (boutId) => {
      log.push(`open ${boutId}`);
      return {
        boutId,
        close: () => log.push(`close ${boutId}`),
      } as unknown as OpenedBout;
    },
    showOnDisplay: (boutId) => log.push(`show ${boutId}`),
  });
  expect(scored.getSnapshot()).toBeUndefined();

  chosenBout.choose("one");
  chosenBout.choose("two");
  expect(scored.getSnapshot()?.boutId).toBe("two");
  chosenBout.clear();

  expect(scored.getSnapshot()).toBeUndefined();
  expect(log).toEqual([
    "open one",
    "show one",
    "open two",
    "close one",
    "show two",
    "close two",
  ]);
});

/** Answers reads with the view given last, and writes as the test says. */
function openWith(answerWrite: () => Promise<Response>) {
  const state = { view: aFullGameView(), reads: 0 };
  const ids: string[] = [];
  const client = createApiClient({
    baseUrl: "http://127.0.0.1:8787",
    fetch: async (request) => {
      if (request.method === "GET") {
        state.reads += 1;
        return Response.json(state.view);
      }
      ids.push(((await request.json()) as { readonly id: string }).id);
      return answerWrite();
    },
  });
  return { bout: openScoredBout(client, "game-1"), state, ids };
}

test("openScoredBout_press_holdsTheAnswerWithoutWaitingForTheStream", async () => {
  const { bout } = openWith(() =>
    Promise.resolve(
      Response.json({ game: aGameView({ version: 2 }), raisedWarnings: [] }),
    ),
  );
  bout.press({ kind: "clock" });
  expect(bout.desk.getSnapshot().last).toMatchObject({ reason: "loading" });
  await vi.advanceTimersByTimeAsync(0);

  bout.press({ kind: "clock" });
  await vi.advanceTimersByTimeAsync(0);

  expect(bout.game.getSnapshot().held?.game.version).toBe(2);
  expect(bout.desk.getSnapshot().last).toMatchObject({ kind: "recorded" });
  bout.close();
});

test("openScoredBout_clockSeenToStop_takesNoStartForHalfASecond", async () => {
  const { bout } = openWith(() => Promise.reject(new Error("unused")));
  await vi.advanceTimersByTimeAsync(0);
  const show = (version: number, running: boolean) => {
    FakeEventSource.opened[0]?.send({
      game: aGameView({ version, mainClock: { running, remainingMs: 60_000 } }),
      lastAction: null,
    });
  };

  show(2, true);
  show(3, false);

  expect(bout.desk.getSnapshot().isStartTooSoon).toBe(true);
  await vi.advanceTimersByTimeAsync(500);
  expect(bout.desk.getSnapshot().isStartTooSoon).toBe(false);
  bout.close();
});

test("openScoredBout_noAnswer_triesAgainForAWhileThenGivesUp", async () => {
  // Node's own AbortSignal.timeout does not follow the fake timers.
  vi.spyOn(AbortSignal, "timeout").mockImplementation((delayMs) => {
    const controller = new AbortController();
    setTimeout(() => {
      controller.abort();
    }, delayMs);
    return controller.signal;
  });
  const { bout, ids, state } = openWith(() =>
    Promise.reject(new TypeError("Failed to fetch")),
  );
  await vi.advanceTimersByTimeAsync(0);
  const readsBefore = state.reads;

  bout.press({ kind: "clock" });
  await vi.advanceTimersByTimeAsync(5900);
  expect(bout.desk.getSnapshot().failures).toEqual([]);
  await vi.advanceTimersByTimeAsync(600);

  expect(ids.length).toBeGreaterThan(10);
  expect(new Set(ids).size).toBe(1);
  expect(bout.desk.getSnapshot().failures).toMatchObject([
    { reason: "unanswered" },
  ]);
  expect(state.reads).toBe(readsBefore + 1);
  bout.close();
});

test("openScoredBout_clockChangeFromElsewhere_readsTheScorekeepersViewOnce", async () => {
  const { bout, state } = openWith(() => Promise.reject(new Error("unused")));
  await vi.advanceTimersByTimeAsync(0);
  expect(state.reads).toBe(1);
  state.view = aFullGameView(["recover-1"], { version: 2 });

  const change = {
    game: aGameView({ version: 2 }),
    lastAction: { kind: "CLOCK_ACTION", entryId: "recover-1" },
  } as const;
  FakeEventSource.opened[0]?.send(change);
  FakeEventSource.opened[0]?.send(change);
  await vi.advanceTimersByTimeAsync(0);

  expect(state.reads).toBe(2);
  expect(bout.desk.getSnapshot().interruptionIds).toEqual(["recover-1"]);
  bout.close();
});

test("createDisplayOpener_opensOneWindowAndThenBringsItForward", () => {
  const display = { closed: false, focus: vi.fn() };
  const open = vi.fn(() => display as unknown as Window);
  const openDisplay = createDisplayOpener(open);

  expect(openDisplay()).toBe(true);
  expect(openDisplay()).toBe(true);
  expect(open).toHaveBeenCalledTimes(1);
  expect(display.focus).toHaveBeenCalledTimes(1);

  display.closed = true;
  openDisplay();
  expect(open).toHaveBeenCalledTimes(2);
  expect(createDisplayOpener(() => null)()).toBe(false);
});

test("createControlScoring_boutChosen_isOpenedAndTheWindowOpensTheDisplay", async () => {
  const open = vi.fn(() => null);
  vi.stubGlobal("window", { open });
  const chosenBout = createChosenBoutStore();
  const client = createApiClient({
    baseUrl: "http://127.0.0.1:8787",
    fetch: () => Promise.resolve(Response.json(aFullGameView())),
  });
  const { bout, openDisplay } = createControlScoring(client, chosenBout);

  chosenBout.choose("game-1");
  await vi.advanceTimersByTimeAsync(0);

  expect(bout.getSnapshot()?.game.getSnapshot().held?.game.id).toBe("game-1");
  expect(openDisplay()).toBe(false);
  expect(open).toHaveBeenCalledWith("/display", "display", "popup");
  chosenBout.clear();
});
