import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createApiClient } from "../gateways/apiClient.ts";
import { aGameView, FakeEventSource } from "../gateways/gameViewFixture.ts";
import { openLiveGame } from "./liveGame.ts";

const frameMs = 16;

beforeEach(() => {
  // Vitest's fake timers move performance.now() with them. Node has no frames: a timer stands in.
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) =>
    setTimeout(callback, frameMs),
  );
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => {
    clearTimeout(frame);
  });
  FakeEventSource.opened.length = 0;
  vi.stubGlobal("EventSource", FakeEventSource);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Answers each load with the next of the given responses, and the last one from then on.
function openWith(...answers: readonly (() => Response)[]) {
  let loads = 0;
  const client = createApiClient({
    baseUrl: "http://127.0.0.1:8787",
    fetch: () => {
      const answer = answers[Math.min(loads, answers.length - 1)];
      loads += 1;
      return answer === undefined
        ? Promise.reject(new Error("No answer given"))
        : Promise.resolve(answer());
    },
  });
  return { opened: openLiveGame(client, "game-1"), loads: () => loads };
}

function running(remainingMs: number): Response {
  return Response.json(
    aGameView({ mainClock: { running: true, remainingMs } }),
  );
}

test("openLiveGame_clockReachesZero_readsTheGameAgainOnce", async () => {
  const { opened, loads } = openWith(
    () => running(1000),
    () =>
      Response.json(
        aGameView({
          status: "TIME_UP",
          serverTime: "2027-01-02T09:00:01.005Z",
          mainClock: { running: false, remainingMs: 0 },
        }),
      ),
  );

  await vi.advanceTimersByTimeAsync(900);
  expect(opened.mainClock.getSnapshot()?.isTimeUp).toBe(false);
  expect(loads()).toBe(1);
  await vi.advanceTimersByTimeAsync(5000);

  expect(opened.mainClock.getSnapshot()?.isTimeUp).toBe(true);
  expect(opened.game.getSnapshot().held?.game.status).toBe("TIME_UP");
  expect(loads()).toBe(2);
});

test("openLiveGame_readAtTheInstantOfZero_isReadOnceMore", async () => {
  const at = (serverTime: string, status: "FIGHTING" | "TIME_UP") =>
    Response.json(
      aGameView({
        status,
        serverTime,
        mainClock: { running: status === "FIGHTING", remainingMs: 0 },
      }),
    );
  const { opened, loads } = openWith(
    () => running(1000),
    () => at("2027-01-02T09:00:01Z", "FIGHTING"),
    () => at("2027-01-02T09:00:01.004Z", "TIME_UP"),
  );

  await vi.advanceTimersByTimeAsync(5000);

  expect(opened.game.getSnapshot().held?.game.status).toBe("TIME_UP");
  expect(loads()).toBe(3);
});

test("openLiveGame_loadFails_reportsItAndTriesAgain", async () => {
  const report = vi.spyOn(console, "error").mockReturnValue();
  const { opened, loads } = openWith(
    () => new Response(null, { status: 503 }),
    () => running(1000),
  );

  await vi.advanceTimersByTimeAsync(2900);
  expect(report).toHaveBeenCalledOnce();
  expect(loads()).toBe(1);
  await vi.advanceTimersByTimeAsync(200);

  expect(opened.game.getSnapshot().held?.game.version).toBe(1);
});

test("close_whileWaitingToTryAgain_neverLoadsAgain", async () => {
  vi.spyOn(console, "error").mockReturnValue();
  const { opened, loads } = openWith(() => new Response(null, { status: 503 }));
  await vi.advanceTimersByTimeAsync(100);

  opened.close();
  await vi.advanceTimersByTimeAsync(60_000);

  expect(loads()).toBe(1);
});

test("close_whileTheClockRuns_closesTheStreamAndStopsTheClock", async () => {
  const { opened } = openWith(() => running(1000));
  await vi.advanceTimersByTimeAsync(100);
  const before = opened.mainClock.getSnapshot();

  opened.close();
  await vi.advanceTimersByTimeAsync(5000);

  expect(before?.isRunning).toBe(true);
  expect(opened.mainClock.getSnapshot()).toBe(before);
  expect(FakeEventSource.opened[0]?.readyState).toBe(FakeEventSource.CLOSED);
});
