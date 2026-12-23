import type { Game, Penalty, Score, SideName } from "./game.ts";

// What happened on a bout that can be taken back: the scores, the penalties and Senshu.

/** What an entry says, whoever records it. */
export type EntryContent = { readonly side: SideName } & (
  | { readonly kind: "score"; readonly level: Score["level"] }
  | { readonly kind: "penalty"; readonly level: Penalty["level"] }
  | { readonly kind: "senshu"; readonly change: "AWARDED" | "WITHDRAWN" }
);

export type LogEntry = {
  readonly entryId: string;
  readonly order: number;
  readonly clockRemainingMs: number | undefined;
  readonly isCancelled: boolean;
  readonly content: EntryContent;
};

/** Newest first. A cancelled entry stays, as the backend keeps it. */
export function boutLog(game: Game): readonly LogEntry[] {
  const ofSide = (side: SideName): readonly LogEntry[] => {
    const { scores, penalties } = side === "AKA" ? game.aka : game.ao;
    return [
      ...scores.map((score) =>
        toEntry(score, { side, kind: "score", level: score.level }),
      ),
      ...penalties.map((penalty) =>
        toEntry(penalty, { side, kind: "penalty", level: penalty.level }),
      ),
    ];
  };
  return [
    ...ofSide("AKA"),
    ...ofSide("AO"),
    ...game.senshuRecords.map((record) =>
      toEntry(record, {
        side: record.side,
        kind: "senshu",
        change: record.change,
      }),
    ),
  ].toSorted((one, other) => other.order - one.order);
}

/** The entry an undo takes back: the newest one that still stands, of one side or of the bout. */
export function undoTarget(game: Game, side?: SideName): LogEntry | undefined {
  return boutLog(game).find(
    ({ content, isCancelled }) =>
      !isCancelled && (side === undefined || content.side === side),
  );
}

const levelsUp = ["CHUI", "HANSOKU_CHUI", "HANSOKU", "SHIKKAKU"] as const;

/** The penalty a step back takes away: the highest one the side holds, and of those the newest. */
export function highestPenalty(
  game: Game,
  side: SideName,
): LogEntry | undefined {
  const standing = boutLog(game).filter(
    ({ content, isCancelled }) =>
      !isCancelled && content.kind === "penalty" && content.side === side,
  );
  return levelsUp
    .toReversed()
    .map((level) =>
      standing.find(
        ({ content }) => content.kind === "penalty" && content.level === level,
      ),
    )
    .find((entry) => entry !== undefined);
}

/**
 * The step above the highest one the side holds, as the ladder on the display shows them. None
 * above HANSOKU: SHIKKAKU is no step.
 */
export function nextPenalty(
  game: Game,
  side: SideName,
): Penalty["level"] | undefined {
  const { chuiCount, hansokuChuiCount, hansokuCount, shikkakuCount } =
    side === "AKA" ? game.aka : game.ao;
  if (hansokuCount > 0 || shikkakuCount > 0) {
    return undefined;
  }
  if (hansokuChuiCount > 0) {
    return "HANSOKU";
  }
  return chuiCount >= game.chuiLimit ? "HANSOKU_CHUI" : "CHUI";
}

function toEntry(
  { entryId, order, clockRemainingMs, isCancelled }: Omit<LogEntry, "content">,
  content: EntryContent,
): LogEntry {
  return { entryId, order, clockRemainingMs, isCancelled, content };
}
