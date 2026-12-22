import type {
  Game,
  GameAction,
  GameChange,
  Penalty,
  Result,
  Score,
  SenshuRecord,
  Side,
  SideName,
} from "./game.ts";

// Made-up games for tests, each stating only the field its test is about.

export function aSide(fields: Partial<Side> = {}): Side {
  return {
    athlete: undefined,
    total: 0,
    hasSenshu: false,
    chuiCount: 0,
    hansokuChuiCount: 0,
    hansokuCount: 0,
    shikkakuCount: 0,
    isDisqualified: false,
    scores: [],
    penalties: [],
    ...fields,
  };
}

export function aResult(fields: Partial<Result> = {}): Result {
  return {
    outcome: "WIN",
    winner: "AKA",
    reason: "POINTS",
    isBothDisqualified: false,
    ...fields,
  };
}

export function aGame(fields: Partial<Game> = {}): Game {
  return {
    id: "game-1",
    version: 1,
    serverTimeMs: 0,
    status: "FIGHTING",
    format: "ELIMINATION",
    isMedalGame: false,
    isExtraGame: false,
    chuiLimit: 3,
    addTimeStepsMs: [10_000, 20_000, 30_000],
    durations: { durationMs: 180_000, offeredMs: [120_000, 180_000] },
    mainClock: { isRunning: false, remainingMs: 180_000 },
    aka: aSide(),
    ao: aSide(),
    clockActions: [],
    senshuRecords: [],
    statusChanges: [],
    result: undefined,
    suggestedResult: undefined,
    panel: [],
    entryIds: [],
    ...fields,
  };
}

export function aScore(entryId: string): GameAction {
  return { kind: "SCORE", entryId };
}

export function aChange(version: number, action?: GameAction): GameChange {
  return { game: aGame({ version }), action };
}

export function aScoreEntry(order: number, fields: Partial<Score> = {}): Score {
  return { ...anEntry(order), level: "YUKO", ...fields };
}

export function aPenaltyEntry(
  order: number,
  fields: Partial<Penalty> = {},
): Penalty {
  return { ...anEntry(order), level: "CHUI", ...fields };
}

export function aSenshuEntry(
  order: number,
  side: SideName,
  fields: Partial<SenshuRecord> = {},
): SenshuRecord {
  return { ...anEntry(order), side, change: "AWARDED", ...fields };
}

function anEntry(order: number) {
  return {
    entryId: `entry-${String(order)}`,
    order,
    clockRemainingMs: undefined,
    isCancelled: false,
  };
}
