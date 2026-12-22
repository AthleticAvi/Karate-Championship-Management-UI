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
      case "clock":
      case "startClock":
      case "pauseClock":
      case "setTime":
      case "end":
      case "void":
      case "reopen":
      case "undo":
        return t(`scoringDesk.asked.${asked.kind}`);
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
          : t("scoringDesk.log.cancel");
    }
  };

  const reasonText = (reason: Result["reason"]): string => t(reasonKey(reason));

  /** A draw has only its reason, and no winner only that both were disqualified. */
  const resultText = ({ winner, reason }: Result): string =>
    winner === undefined
      ? reasonText(reason)
      : t("scoringDesk.resultFor", {
          side: sideText(winner),
          reason: reasonText(reason),
        });

  return { entryText, askedText, reasonText, resultText };
}
