import type { Game, GameAction, GameChange, Result, Side } from "./game.ts";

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
    isMedalGame: false,
    isExtraGame: false,
    chuiLimit: 3,
    durations: { durationMs: 180_000, offeredMs: [120_000, 180_000] },
    mainClock: { isRunning: false, remainingMs: 180_000 },
    aka: aSide(),
    ao: aSide(),
    clockActions: [],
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
