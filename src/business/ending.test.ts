import { expect, test } from "vitest";
import {
  firstChoice,
  outcomesOf,
  reasonsOf,
  resultOf,
  withOutcome,
} from "./ending.ts";
import { aGame, aResult } from "./gameFixture.ts";

const byPoints = aGame({ suggestedResult: aResult({ winner: "AKA" }) });
const byJudges = aGame({
  suggestedResult: aResult({ winner: undefined, reason: "HANTEI" }),
});
const bothOut = aResult({
  outcome: "NO_RESULT",
  winner: undefined,
  reason: "DOUBLE_DISQUALIFICATION",
  isBothDisqualified: true,
});

test("firstChoice_suggestion_isItsOutcomeAndReason", () => {
  expect(firstChoice(aGame())).toEqual({
    outcome: undefined,
    reason: undefined,
  });
  expect(firstChoice(byPoints)).toEqual({ outcome: "AKA", reason: "POINTS" });
  expect(firstChoice(byJudges)).toEqual({
    outcome: undefined,
    reason: "HANTEI",
  });
  expect(firstChoice(aGame({ suggestedResult: bothOut }))).toEqual({
    outcome: "NONE",
    reason: "DOUBLE_DISQUALIFICATION",
  });
  expect(
    firstChoice(
      aGame({
        suggestedResult: aResult({
          outcome: "DRAW",
          winner: undefined,
          reason: "HIKIWAKE",
        }),
      }),
    ),
  ).toEqual({ outcome: "DRAW", reason: "HIKIWAKE" });
});

test("outcomesOf_drawOnlyInARoundRobin", () => {
  expect(outcomesOf(aGame(), ["AO", "AKA"])).toEqual(["AO", "AKA", "NONE"]);
  expect(outcomesOf(aGame({ format: "ROUND_ROBIN" }), ["AO", "AKA"])).toEqual([
    "AO",
    "AKA",
    "DRAW",
    "NONE",
  ]);
});

test("reasonsOf_beforeTheStart_onlyWhatKeepsAnAthleteOffTheMat", () => {
  expect(reasonsOf(aGame({ status: "NOT_STARTED" }), "AO")).toEqual([
    "KIKEN",
    "SHIKKAKU",
  ]);
  expect(reasonsOf(aGame(), "AO")).toContain("POINTS");
  expect(reasonsOf(aGame(), undefined)).toEqual([]);
});

test("withOutcome_keepsTheReasonOnlyWhereTheSuggestionBacksIt", () => {
  expect(withOutcome(byPoints, "AKA").reason).toBe("POINTS");
  expect(withOutcome(byPoints, "AO").reason).toBeUndefined();
  expect(withOutcome(byJudges, "AO").reason).toBe("HANTEI");
  expect(withOutcome(byJudges, "NONE").reason).toBe("DOUBLE_DISQUALIFICATION");
  expect(withOutcome(aGame(), "DRAW").reason).toBe("HIKIWAKE");
  expect(withOutcome(aGame(), "AO").reason).toBeUndefined();
});

test("resultOf_choice_isTheResultToRecord", () => {
  expect(
    resultOf(byPoints, { outcome: "AO", reason: undefined }),
  ).toBeUndefined();
  expect(resultOf(byPoints, firstChoice(byPoints))).toEqual(
    aResult({ winner: "AKA" }),
  );
  expect(
    resultOf(byPoints, { outcome: undefined, reason: "HANTEI" }),
  ).toBeUndefined();
  expect(resultOf(byPoints, { outcome: "AO", reason: "KIKEN" })).toEqual({
    outcome: "WIN",
    winner: "AO",
    reason: "KIKEN",
    isBothDisqualified: false,
  });
  expect(
    resultOf(aGame(), { outcome: "NONE", reason: "DOUBLE_DISQUALIFICATION" }),
  ).toEqual(bothOut);
  expect(
    resultOf(aGame(), { outcome: "DRAW", reason: "HIKIWAKE" }),
  ).toMatchObject({ outcome: "DRAW", isBothDisqualified: false });
});

test("resultOf_medalBoutWithBothDisqualified_keepsThatWithTheWinner", () => {
  const game = aGame({
    suggestedResult: aResult({ reason: "POINTS", isBothDisqualified: true }),
  });

  expect(resultOf(game, firstChoice(game))?.isBothDisqualified).toBe(true);
  expect(
    resultOf(game, { outcome: "AO", reason: "KIKEN" })?.isBothDisqualified,
  ).toBe(false);
});
