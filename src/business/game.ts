// A Kumite game as anyone may see it: what both windows show, and what changed it.

export type SideName = "AKA" | "AO";

export type GameStatus =
  "NOT_STARTED" | "FIGHTING" | "TIME_UP" | "DECIDED" | "APPROVED" | "VOIDED";

export type Athlete = {
  readonly id: string;
  /** Absent when the backend no longer knows the athlete. */
  readonly name: string | undefined;
};

/** Where an entry stands in the game's history. */
type Recorded = {
  readonly entryId: string;
  /** Its place among every entry of the game, the first being 1. */
  readonly order: number;
  /** The time the main clock showed, when it was sent with the entry. */
  readonly clockRemainingMs: number | undefined;
};

export type Score = Recorded & {
  readonly level: "IPPON" | "WAZA_ARI" | "YUKO";
  readonly isCancelled: boolean;
};

export type Penalty = Recorded & {
  readonly level: "CHUI" | "HANSOKU_CHUI" | "HANSOKU" | "SHIKKAKU";
  readonly isCancelled: boolean;
};

export type SenshuRecord = Recorded & {
  readonly side: SideName;
  readonly change: "AWARDED" | "WITHDRAWN";
  readonly isCancelled: boolean;
};

export type Side = {
  readonly athlete: Athlete | undefined;
  readonly total: number;
  readonly hasSenshu: boolean;
  readonly chuiCount: number;
  readonly hansokuChuiCount: number;
  readonly hansokuCount: number;
  readonly shikkakuCount: number;
  readonly isDisqualified: boolean;
  readonly scores: readonly Score[];
  readonly penalties: readonly Penalty[];
};

export type ClockAction = {
  readonly entryId: string;
  readonly timer: "MAIN" | "MEDICAL";
  readonly action:
    "START" | "PAUSE" | "RESTART" | "ADD_TIME" | "SET_TIME" | "TIME_UP";
};

export type StatusChange = {
  readonly entryId: string;
  readonly kind: "APPROVE" | "REOPEN" | "VOID";
};

export type Result = {
  readonly outcome: "WIN" | "DRAW" | "NO_RESULT";
  readonly winner: SideName | undefined;
  readonly reason:
    | "LEAD"
    | "POINTS"
    | "SENSHU"
    | "IPPON"
    | "WAZA_ARI"
    | "HANTEI"
    | "HIKIWAKE"
    | "HANSOKU"
    | "SHIKKAKU"
    | "KIKEN"
    | "DOUBLE_DISQUALIFICATION";
  readonly isBothDisqualified: boolean;
};

export type PanelRole = "REFEREE" | "JUDGE" | "KANSA" | "VIDEO_REVIEW_JUDGE";

export type PanelMember = {
  readonly referee: {
    readonly id: string;
    /** Absent when the backend no longer knows the referee. */
    readonly name: string | undefined;
  };
  readonly role: PanelRole;
};

/** How long the bout lasts, and the lengths the backend offers to choose from. */
export type Durations = {
  readonly durationMs: number;
  readonly offeredMs: readonly number[];
};

export type Game = {
  readonly id: string;
  /** One higher after each write. */
  readonly version: number;
  /** When the backend read the game, in epoch milliseconds: `mainClock` was true then. */
  readonly serverTimeMs: number;
  readonly status: GameStatus;
  readonly format: "ELIMINATION" | "ROUND_ROBIN";
  readonly isMedalGame: boolean;
  readonly isExtraGame: boolean;
  /** The CHUI a side may get before the next warning is HANSOKU CHUI. */
  readonly chuiLimit: number;
  readonly durations: Durations;
  /** The amounts of time the backend offers to add to the clock. */
  readonly addTimeStepsMs: readonly number[];
  readonly mainClock: {
    readonly isRunning: boolean;
    readonly remainingMs: number;
  };
  readonly aka: Side;
  readonly ao: Side;
  readonly clockActions: readonly ClockAction[];
  readonly senshuRecords: readonly SenshuRecord[];
  readonly statusChanges: readonly StatusChange[];
  readonly result: Result | undefined;
  readonly suggestedResult: Result | undefined;
  readonly panel: readonly PanelMember[];
  /** Every entry recorded on the game, of every kind. */
  readonly entryIds: readonly string[];
};

/** The entry that changed a game. Its `entryId` finds it in the game's list of that kind. */
export type GameAction = {
  readonly kind:
    | "SCORE"
    | "PENALTY"
    | "CLOCK_ACTION"
    | "SENSHU_RECORD"
    | "ASSIGNMENT"
    | "AMENDMENT"
    | "RESULT"
    | "STATUS_CHANGE";
  readonly entryId: string;
};

export type GameChange = {
  readonly game: Game;
  /** Absent after a settings change, which records no entry. */
  readonly action: GameAction | undefined;
};

export type GameLookup =
  | { readonly kind: "found"; readonly game: Game }
  | { readonly kind: "notFound" };
