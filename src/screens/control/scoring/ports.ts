import type { Desk } from "../../../business/desk.ts";
import type { ActionRecorder } from "../../../business/recordActions.ts";
import type { ReadableStore } from "../../../data/store.ts";
import type { FollowedGame } from "../../shared/Scoreboard.tsx";

// What the scoring view needs, which src/app/scoredBout.ts wires to the backend.

/** The bout being scored, live, and what the scorekeeper can do to it. */
export type ScoredBout = FollowedGame &
  Omit<ActionRecorder, "noteInterruptions"> & {
    readonly boutId: string;
    readonly desk: ReadableStore<Desk>;
  };

/** `false` when the browser refused to open the window. */
export type OpenDisplay = () => boolean;
