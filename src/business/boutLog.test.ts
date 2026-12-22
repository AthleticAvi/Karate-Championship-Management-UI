import { expect, test } from "vitest";
import { boutLog, highestPenalty, nextPenalty, undoTarget } from "./boutLog.ts";
import {
  aGame,
  aPenaltyEntry,
  aScoreEntry,
  aSenshuEntry,
  aSide,
} from "./gameFixture.ts";

test("boutLog_entriesOfBothSides_areNewestFirstWithTheCancelledOnes", () => {
  const game = aGame({
    aka: aSide({
      scores: [aScoreEntry(3), aScoreEntry(9, { isCancelled: true })],
      penalties: [aPenaltyEntry(7)],
    }),
    ao: aSide({ scores: [aScoreEntry(8, { level: "IPPON" })] }),
    senshuRecords: [aSenshuEntry(4, "AO")],
  });

  const log = boutLog(game);

  expect(log.map(({ order }) => order)).toEqual([9, 8, 7, 4, 3]);
  expect(log[0]?.isCancelled).toBe(true);
  expect(log.map(({ content }) => content)).toEqual([
    { kind: "score", side: "AKA", level: "YUKO" },
    { kind: "score", side: "AO", level: "IPPON" },
    { kind: "penalty", side: "AKA", level: "CHUI" },
    { kind: "senshu", side: "AO", change: "AWARDED" },
    { kind: "score", side: "AKA", level: "YUKO" },
  ]);
});

test("undoTarget_newestAlreadyCancelled_isTheOneBefore", () => {
  const game = aGame({
    aka: aSide({
      scores: [aScoreEntry(3), aScoreEntry(9, { isCancelled: true })],
    }),
    senshuRecords: [aSenshuEntry(4, "AKA")],
  });

  expect(undoTarget(game)?.entryId).toBe("entry-4");
  expect(undoTarget(aGame())).toBeUndefined();
});

test("undoTarget_ofASide_isItsOwnNewestThatStands", () => {
  const game = aGame({
    aka: aSide({
      scores: [aScoreEntry(3), aScoreEntry(8, { isCancelled: true })],
    }),
    senshuRecords: [aSenshuEntry(5, "AO")],
  });

  expect(undoTarget(game, "AKA")?.entryId).toBe("entry-3");
  expect(undoTarget(game, "AO")?.entryId).toBe("entry-5");
  expect(undoTarget(aGame(), "AO")).toBeUndefined();
});

test.each([
  { counts: {}, next: "CHUI" },
  { counts: { chuiCount: 1 }, next: "CHUI" },
  { counts: { chuiCount: 2 }, next: "HANSOKU_CHUI" },
  { counts: { hansokuChuiCount: 1 }, next: "HANSOKU" },
  { counts: { chuiCount: 2, hansokuCount: 1 }, next: undefined },
  { counts: { shikkakuCount: 1 }, next: undefined },
])("nextPenalty_$counts_is_$next", ({ counts, next }) => {
  const game = aGame({ chuiLimit: 2, ao: aSide(counts) });

  expect(nextPenalty(game, "AO")).toBe(next);
  expect(nextPenalty(game, "AKA")).toBe("CHUI");
});

test("highestPenalty_severalLevels_isTheHighestStandingAndNotTheNewest", () => {
  const game = aGame({
    aka: aSide({
      penalties: [
        aPenaltyEntry(1),
        aPenaltyEntry(2),
        aPenaltyEntry(3, { level: "HANSOKU_CHUI" }),
        aPenaltyEntry(4),
        aPenaltyEntry(5, { level: "HANSOKU", isCancelled: true }),
      ],
    }),
  });

  expect(highestPenalty(game, "AKA")?.entryId).toBe("entry-3");
  expect(highestPenalty(game, "AO")).toBeUndefined();
});

test("highestPenalty_sameLevelTwice_isTheNewer", () => {
  const game = aGame({
    ao: aSide({ penalties: [aPenaltyEntry(1), aPenaltyEntry(2)] }),
  });

  expect(highestPenalty(game, "AO")?.entryId).toBe("entry-2");
});
