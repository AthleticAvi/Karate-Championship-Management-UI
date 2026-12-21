import { http, HttpResponse } from "msw/http";
import { sse } from "msw/sse";
import { useSyncExternalStore } from "react";
import { expect, onTestFinished } from "vitest";
import { render } from "vitest-browser-react";
import { createApiClient } from "../gateways/apiClient.ts";
import { aGameView, aSideView } from "../gateways/gameViewFixture.ts";
import { openLiveGame, type OpenedGame } from "./liveGame.ts";
import { test } from "./testing/network.ts";

// The model in the browser: its own fetch, EventSource and frames, read as a window reads it.

const gameUrl = "/api/v1/kumite-games/game-1";
const changesUrl = `${gameUrl}/changes`;

function Probe({ opened }: { readonly opened: OpenedGame }) {
  const live = useSyncExternalStore(
    opened.game.subscribe,
    opened.game.getSnapshot,
  );
  const clock = useSyncExternalStore(
    opened.mainClock.subscribe,
    opened.mainClock.getSnapshot,
  );
  return (
    <dl>
      <dd data-testid="connection">{live.connection}</dd>
      <dd data-testid="total">{live.held?.game.aka.total}</dd>
      <dd data-testid="action">{live.latestAction?.entryId}</dd>
      <dd data-testid="time-up">{String(clock?.isTimeUp)}</dd>
    </dl>
  );
}

async function show() {
  const opened = openLiveGame(createApiClient(), "game-1");
  onTestFinished(opened.close);
  const screen = await render(<Probe opened={opened} />);
  return {
    connection: screen.getByTestId("connection"),
    total: screen.getByTestId("total"),
    action: screen.getByTestId("action"),
    timeUp: screen.getByTestId("time-up"),
  };
}

function atVersion(version: number, total: number) {
  return aGameView({ version, aka: aSideView({ total }) });
}

test("openLiveGame_streamOfChanges_updatesTheStore", async ({ network }) => {
  const sends: ((version: number) => void)[] = [];
  network.use(
    http.get(gameUrl, () => HttpResponse.json(atVersion(1, 0))),
    sse(changesUrl, ({ client }) => {
      sends.push((version) => {
        client.send({
          id: String(version),
          data: JSON.stringify({
            game: atVersion(version, version * 10),
            lastAction: { kind: "SCORE", entryId: `score-${String(version)}` },
          }),
        });
      });
    }),
  );
  const { connection, total, action } = await show();
  await expect.element(connection).toHaveTextContent("live");
  await expect.element(total).toHaveTextContent("0");

  sends[0]?.(2);
  await expect.element(total).toHaveTextContent("20");
  await expect.element(action).toHaveTextContent("score-2");
  sends[0]?.(3);

  await expect.element(total).toHaveTextContent("30");
  await expect.element(action).toHaveTextContent("score-3");
});

test("openLiveGame_droppedConnection_reloadsOnceItIsBack", async ({
  network,
}) => {
  let backendTotal = 5;
  const drops: (() => void)[] = [];
  network.use(
    http.get(gameUrl, () =>
      HttpResponse.json(atVersion(backendTotal, backendTotal)),
    ),
    // Never sends the game itself, so only a reload can bring the change made meanwhile.
    sse(changesUrl, ({ client }) => {
      client.send({ retry: 10 });
      drops.push(() => {
        client.close();
      });
    }),
  );
  const { connection, total } = await show();
  await expect.element(connection).toHaveTextContent("live");
  await expect.element(total).toHaveTextContent("5");

  backendTotal = 6;
  drops[0]?.();

  await expect.element(total).toHaveTextContent("6");
  await expect.element(connection).toHaveTextContent("live");
  expect(drops).toHaveLength(2);
});

test("openLiveGame_clockRunsOut_countsToZeroInTheBrowser", async ({
  network,
}) => {
  let loads = 0;
  network.use(
    http.get(gameUrl, () => {
      loads += 1;
      return HttpResponse.json(
        loads === 1
          ? aGameView({ mainClock: { running: true, remainingMs: 300 } })
          : aGameView({
              status: "TIME_UP",
              serverTime: "2027-01-02T09:00:00.310Z",
              mainClock: { running: false, remainingMs: 0 },
            }),
      );
    }),
    sse(changesUrl, () => undefined),
  );
  const { timeUp } = await show();

  await expect.element(timeUp).toHaveTextContent("false");
  await expect.element(timeUp).toHaveTextContent("true");
  await expect.poll(() => loads).toBe(2);
});
