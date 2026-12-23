import { useSyncExternalStore } from "react";
import { noCues, type Cues } from "../../business/cues.ts";
import type { LiveGame } from "../../business/liveGame.ts";
import type { MainClock } from "../../business/mainClock.ts";
import type { Settings } from "../../business/settings.ts";
import { createStore, type ReadableStore } from "../../data/store.ts";
import { ClockBlock } from "./ClockBlock.tsx";
import { EventBanner } from "./EventBanner.tsx";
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
  /** What to animate as it happens. Without it the board stays still: a thumbnail. */
  readonly cues?: ReadableStore<Cues> | undefined;
  readonly settings: Settings;
};

/**
 * What the audience sees, filling the box it is put in: the display window, or a thumbnail of it.
 * With no game to show it is idle.
 */
export function Scoreboard({ followed, cues, settings }: ScoreboardProps) {
  return (
    // Another theme is another board: what was measured in the old one, such as a name, starts anew.
    <Stage key={settings.displayTheme} theme={settings.displayTheme}>
      {followed === undefined ? (
        <IdleBoard settings={settings} />
      ) : (
        <GameBoard followed={followed} cues={cues} settings={settings} />
      )}
    </Stage>
  );
}

type GameBoardProps = {
  readonly followed: FollowedGame;
  readonly cues: ReadableStore<Cues> | undefined;
  readonly settings: Settings;
};

function GameBoard({
  followed: { game: store, mainClock },
  cues: cueStore = still,
  settings,
}: GameBoardProps) {
  const { held, connection } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  const cues = useSyncExternalStore(cueStore.subscribe, cueStore.getSnapshot);
  const isAnimated = cueStore !== still;
  if (held === undefined || connection === "notFound") {
    return <IdleBoard settings={settings} />;
  }
  const { game } = held;
  return (
    // A new game starts a new board, so no change from one to the other is taken for an event.
    <div key={game.id} className={classes.board}>
      {sidesFromLeft(settings.leftSide).map((side) => (
        <SidePanel
          key={side}
          side={side}
          place={side === settings.leftSide ? "left" : "right"}
          game={game}
          cues={cues}
          isAnimated={isAnimated}
          digits={settings.digits}
        />
      ))}
      <ClockBlock
        game={game}
        clock={mainClock}
        isInterrupted={connection === "interrupted"}
        isResultNew={cues.approvalId !== undefined}
        isAnimated={isAnimated}
        settings={settings}
      />
      {isAnimated && (
        <EventBanner cue={cues.banner?.cue} leftSide={settings.leftSide} />
      )}
    </div>
  );
}

// No cue ever, for a board that only shows how things stand.
const still = createStore(noCues);
