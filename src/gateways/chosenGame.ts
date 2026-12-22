// The game the display shows, chosen in the control window. Both windows are on one origin, so
// the browser carries the messages: https://developer.mozilla.org/docs/Web/API/BroadcastChannel

/** What travels on the channel. The display asks when it opens, as it hears nothing from before. */
export type DisplayMessage =
  | { readonly kind: "whichGame" }
  | { readonly kind: "showGame"; readonly gameId: string };

export const displayChannelName = "display";

/** Asks the control window for its game, hears each one it chooses, and returns the stop. */
export function listenForChosenGame(
  choose: (gameId: string) => void,
): () => void {
  const channel = new BroadcastChannel(displayChannelName);
  channel.addEventListener(
    "message",
    ({ data }: MessageEvent<DisplayMessage>) => {
      if (data.kind === "showGame") {
        choose(data.gameId);
      }
    },
  );
  channel.postMessage({ kind: "whichGame" } satisfies DisplayMessage);
  return () => {
    channel.close();
  };
}

/**
 * The control window's end of the channel: tells the display each game chosen, and the current one
 * to a display that opens later. Opens the channel with the first game.
 */
export function createGameChooser(): (gameId: string) => void {
  let channel: BroadcastChannel | undefined;
  let current: string;
  const tell = (to: BroadcastChannel) => {
    to.postMessage({
      kind: "showGame",
      gameId: current,
    } satisfies DisplayMessage);
  };
  return (gameId) => {
    current = gameId;
    if (channel === undefined) {
      const opened = new BroadcastChannel(displayChannelName);
      opened.addEventListener(
        "message",
        ({ data }: MessageEvent<DisplayMessage>) => {
          if (data.kind === "whichGame") {
            tell(opened);
          }
        },
      );
      channel = opened;
    }
    tell(channel);
  };
}
