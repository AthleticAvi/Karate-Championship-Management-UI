import { useSyncExternalStore } from "react";
import type { LiveGame } from "../../business/liveGame.ts";
import type { MainClock } from "../../business/mainClock.ts";
import type { Settings } from "../../business/settings.ts";
import type { ReadableStore } from "../../data/store.ts";
import { ClockBlock } from "./ClockBlock.tsx";
import { IdleBoard } from "./IdleBoard.tsx";
import classes from "./Scoreboard.module.css";
import { SidePanel } from "./SidePanel.tsx";
import { sidesFromLeft } from "./sides.ts";
import { Stage } from "./Stage.tsx";

/** One game as a window follows it. */
export type FollowedGame = {
  readonly game: ReadableStore<LiveGame>;
  readonly mainClock: ReadableStore<MainClock | undefined>;
};

type ScoreboardProps = {
  readonly followed: FollowedGame | undefined;
  readonly settings: Settings;
};

/**
 * What the audience sees, filling the box it is put in: the display window, or a thumbnail of it.
 * With no game to show it is idle.
 */
export function Scoreboard({ followed, settings }: ScoreboardProps) {
  return (
    <Stage>
      {followed === undefined ? (
        <IdleBoard settings={settings} />
      ) : (
        <GameBoard followed={followed} settings={settings} />
      )}
    </Stage>
  );
}

type GameBoardProps = {
  readonly followed: FollowedGame;
  readonly settings: Settings;
};

function GameBoard({
  followed: { game: store, mainClock },
  settings,
}: GameBoardProps) {
  const { held, connection } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  if (held === undefined || connection === "notFound") {
    return <IdleBoard settings={settings} />;
  }
  const { game } = held;
  const [left, right] = sidesFromLeft(settings.leftSide);
  return (
    <div className={classes.board}>
      <SidePanel
        side={left}
        place="left"
        game={game}
        digits={settings.digits}
      />
      <SidePanel
        side={right}
        place="right"
        game={game}
        digits={settings.digits}
      />
      <ClockBlock
        game={game}
        clock={mainClock}
        isInterrupted={connection === "interrupted"}
        settings={settings}
      />
    </div>
  );
}
