import type { Desk } from "../../../business/desk.ts";
import type { ActionRecorder } from "../../../business/recordActions.ts";
import type { ReadableStore } from "../../../data/store.ts";
import type { FollowedGame } from "../../shared/Scoreboard.tsx";

// What the scoring view needs, which src/app/scoredBout.ts wires to the backend.

/** The bout being scored, live, and what the scorekeeper can do to it. */
export type ScoredBout = FollowedGame &
  Omit<ActionRecorder, "noteClock" | "noteInterruptions"> & {
    readonly boutId: string;
    /** Reads the game again: a renamed athlete is not pushed. */
    readonly reload: () => void;
    readonly desk: ReadableStore<Desk>;
  };

/** Opens the display window, or brings it forward. `false` when the browser refused. */
export type OpenDisplay = () => boolean;

export type ControlScoring = {
  readonly bout: ReadableStore<ScoredBout | undefined>;
  readonly openDisplay: OpenDisplay;
};
