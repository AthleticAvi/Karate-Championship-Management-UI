import { useTranslation } from "react-i18next";
import type { EntryContent } from "../../../business/boutLog.ts";
import type { Asked } from "../../../business/desk.ts";
import type {
  Penalty,
  Result,
  Score,
  SideName,
} from "../../../business/game.ts";

// The keys of the terms, and how the messages of this view name what was done.

export function sideKey(side: SideName) {
  return side === "AKA" ? "aka" : "ao";
}

export function otherSide(side: SideName): SideName {
  return side === "AKA" ? "AO" : "AKA";
}

export function scoreKey(level: Score["level"]) {
  switch (level) {
    case "YUKO":
      return "yuko";
    case "WAZA_ARI":
      return "wazaAri";
    case "IPPON":
      return "ippon";
  }
}

export function penaltyKey(level: Penalty["level"]) {
  switch (level) {
    case "CHUI":
      return "chui";
    case "HANSOKU_CHUI":
      return "hansokuChui";
    case "HANSOKU":
      return "hansoku";
    case "SHIKKAKU":
      return "shikkaku";
  }
}

function reasonKey(reason: Result["reason"]) {
  switch (reason) {
    case "LEAD":
      return "terms.meaning.lead";
    case "POINTS":
      return "terms.meaning.points";
    case "SENSHU":
      return "terms.meaning.senshu";
    // The most Ippon, or the most Waza-ari: the translation names one score, not the reason.
    case "IPPON":
      return "terms.japanese.ippon";
    case "WAZA_ARI":
      return "terms.japanese.wazaAri";
    case "HANTEI":
      return "terms.meaning.hantei";
    case "HIKIWAKE":
      return "terms.meaning.hikiwake";
    case "HANSOKU":
      return "terms.meaning.hansoku";
    case "SHIKKAKU":
      return "terms.meaning.shikkaku";
    case "KIKEN":
      return "terms.meaning.kiken";
    case "DOUBLE_DISQUALIFICATION":
      return "terms.meaning.doubleDisqualification";
  }
}

/** Whether the winner has it from what the other side did. */
export function isOut(reason: Result["reason"]): boolean {
  return ["HANSOKU", "SHIKKAKU", "KIKEN"].includes(reason);
}

export function useAskedText() {
  const { t } = useTranslation();
  const sideText = (side: SideName) => t(`terms.meaning.${sideKey(side)}`);

  const entryText = (content: EntryContent): string => {
    const what = () => {
      switch (content.kind) {
        case "score":
          return t(`terms.meaning.${scoreKey(content.level)}`);
        case "penalty":
          return t(`terms.meaning.${penaltyKey(content.level)}`);
        case "senshu":
          return t(
            content.change === "AWARDED"
              ? "scoringDesk.senshuAwarded"
              : "scoringDesk.senshuWithdrawn",
          );
      }
    };
    return t("scoringDesk.entry", {
      side: sideText(content.side),
      what: what(),
    });
  };

  const askedText = (asked: Asked): string => {
    switch (asked.kind) {
      case "startClock":
      case "pauseClock":
      case "setTime":
      case "end":
      case "void":
      case "reopen":
      case "undo":
        return t(`scoringDesk.asked.${asked.kind}`);
      case "addTime":
        return t("scoringDesk.asked.addTime", {
          seconds: asked.amountMs / 1000,
        });
      case "score":
        return entryText(asked);
      case "record":
        return entryText(asked.content);
      case "nextPenalty":
      case "previousPenalty":
        return t("scoringDesk.entry", {
          side: sideText(asked.side),
          what: t(`scoringDesk.${asked.kind}`),
        });
      case "senshu":
        return t("scoringDesk.entry", {
          side: sideText(asked.side),
          what: t("terms.meaning.senshu"),
        });
      case "cancel":
        return "target" in asked
          ? t("scoringDesk.asked.cancel", {
              entry: entryText(asked.target.content),
            })
          : t("scoringDesk.asked.undo");
    }
  };

  /** Beside its winner, a reason that is the other side's doing names that side. */
  const reasonText = (reason: Result["reason"], winner?: SideName): string => {
    if (winner === undefined) {
      return t(reasonKey(reason));
    }
    const loser = sideText(otherSide(winner));
    switch (reason) {
      case "HANSOKU":
        return t("scoringDesk.lost.hansoku", { loser });
      case "SHIKKAKU":
        return t("scoringDesk.lost.shikkaku", { loser });
      case "KIKEN":
        return t("scoringDesk.lost.kiken", { loser });
      case "LEAD":
      case "POINTS":
      case "SENSHU":
      case "IPPON":
      case "WAZA_ARI":
      case "HANTEI":
      case "HIKIWAKE":
      case "DOUBLE_DISQUALIFICATION":
        return t(reasonKey(reason));
    }
  };

  /** Who won, then why. A draw has only its reason, and no winner only that both were disqualified. */
  const resultLines = ({
    winner,
    reason,
    isBothDisqualified,
  }: Result): readonly [string, string | undefined] => {
    // A medal bout still has its winner then, or the judges to name one.
    const both =
      isBothDisqualified && reason !== "DOUBLE_DISQUALIFICATION"
        ? t("terms.meaning.doubleDisqualification")
        : undefined;
    if (winner === undefined) {
      return [reasonText(reason), both];
    }
    const own = reasonText(reason, winner);
    const why = both === undefined ? own : `${both}. ${own}`;
    return [t("scoringDesk.won", { winner: sideText(winner) }), why];
  };

  /** What there is to stop the clock for: a lead by its points, a side that is out by its name. */
  const whyStop = (result: Result, leadPoints: number): string => {
    const { winner, reason, isBothDisqualified } = result;
    if (isBothDisqualified) {
      return `${t("terms.meaning.doubleDisqualification")}.`;
    }
    if (winner !== undefined && reason === "LEAD") {
      return `${t("scoringDesk.notice.leads", {
        winner: sideText(winner),
        count: leadPoints,
      })}.`;
    }
    const [who, why] = resultLines(result);
    // A side that is out says all of it.
    return why === undefined || isOut(reason)
      ? `${why ?? who}.`
      : `${who}. ${why}.`;
  };

  return { entryText, askedText, reasonText, resultLines, whyStop };
}
