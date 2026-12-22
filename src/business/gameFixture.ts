import type { Game, GameAction, GameChange, Side } from "./game.ts";

// Made-up games for tests, each stating only the field its test is about.

const side: Side = {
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
};

export function aGame(fields: Partial<Game> = {}): Game {
  return {
    id: "game-1",
    version: 1,
    serverTimeMs: 0,
    status: "FIGHTING",
    isMedalGame: false,
    isExtraGame: false,
    mainClock: { isRunning: false, remainingMs: 180_000 },
    aka: side,
    ao: side,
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
