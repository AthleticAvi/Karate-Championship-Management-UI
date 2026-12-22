import { expect, onTestFinished, test, vi } from "vitest";
import {
  createGameChooser,
  displayChannelName,
  listenForChosenGame,
  type DisplayMessage,
} from "./chosenGame.ts";

// Node's own BroadcastChannel, with the control window's end held by the test.
function controlWindow() {
  const channel = new BroadcastChannel(displayChannelName);
  const heard: unknown[] = [];
  channel.addEventListener("message", (event: MessageEvent<unknown>) => {
    heard.push(event.data);
  });
  onTestFinished(() => {
    channel.close();
  });
  const post = (message: DisplayMessage) => {
    channel.postMessage(message);
  };
  return { heard, post };
}

test("listenForChosenGame_opened_asksWhichGame", async () => {
  const { heard } = controlWindow();

  onTestFinished(listenForChosenGame(() => undefined));

  await vi.waitFor(() => {
    expect(heard).toEqual([{ kind: "whichGame" }]);
  });
});

test("listenForChosenGame_gamesChosen_hearsEachUntilStopped", async () => {
  const { post } = controlWindow();
  const chosen: string[] = [];
  const stop = listenForChosenGame((gameId) => chosen.push(gameId));
  const after: string[] = [];
  onTestFinished(listenForChosenGame((gameId) => after.push(gameId)));

  post({ kind: "whichGame" });
  post({ kind: "showGame", gameId: "game-1" });
  await vi.waitFor(() => {
    expect(chosen).toEqual(["game-1"]);
  });
  stop();
  post({ kind: "showGame", gameId: "game-2" });

  // The second listener shows the message went out.
  await vi.waitFor(() => {
    expect(after).toEqual(["game-1", "game-2"]);
  });
  expect(chosen).toEqual(["game-1"]);
});

test("createGameChooser_displayOpenBeforeAndAfterTheChoice_showsTheLatest", async () => {
  const choose = createGameChooser();
  const early: string[] = [];
  onTestFinished(listenForChosenGame((gameId) => early.push(gameId)));

  choose("game-1");
  choose("game-2");
  const late: string[] = [];
  onTestFinished(listenForChosenGame((gameId) => late.push(gameId)));

  await vi.waitFor(() => {
    expect(early.slice(0, 2)).toEqual(["game-1", "game-2"]);
    expect(late).toEqual(["game-2"]);
  });
});
