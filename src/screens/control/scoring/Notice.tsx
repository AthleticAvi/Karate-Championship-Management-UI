import { useTranslation } from "react-i18next";
import {
  needsLook,
  type Asked,
  type Desk,
  type DeskMessage,
  type Warning,
} from "../../../business/desk.ts";
import type { LiveGame } from "../../../business/liveGame.ts";
import { AlertMark } from "../AlertMark.tsx";
import { Button } from "../Button.tsx";
import classes from "./Notice.module.css";
import { ResultCard } from "./ResultCard.tsx";
import { useAskedText } from "./useAskedText.tsx";

type NoticeProps = {
  readonly desk: Desk;
  /** What there is to tell, in order. */
  readonly messages: readonly DeskMessage[];
  readonly live: LiveGame;
  readonly onDismiss: (entryIds: readonly string[]) => void;
  readonly onEnd: () => void;
};

/** What the scorekeeper is told, in a place always kept for it. */
export function Notice({
  desk,
  messages,
  live,
  onDismiss,
  onEnd,
}: NoticeProps) {
  const { t } = useTranslation();
  const { askedText, resultLines, whyStop } = useAskedText();
  const [first] = messages;
  const failures = messages.flatMap((message) =>
    "failures" in message ? message.failures : [],
  );
  const [current] = desk.pending;
  const texts = (all: readonly { readonly asked: Asked }[]) =>
    new Intl.ListFormat(document.documentElement.lang, {
      type: "conjunction",
    }).format(all.map(({ asked }) => askedText(asked)));

  const text = (message: DeskMessage) => {
    switch (message.kind) {
      case "startedLate":
      case "unanswered":
      case "notRecorded":
      case "timeFirst":
      case "changed":
      case "refused":
        return t(`scoringDesk.notice.${message.kind}`, {
          what: texts(message.failures),
        });
      case "blocked":
        return t(`scoringDesk.blocked.${message.reason}`);
      case "clockInterrupted":
        return t("scoringDesk.notice.clockInterrupted");
      case "resultWhileRunning":
        return `${whyStop(message.result, message.leadPoints)} ${t("scoringDesk.notice.stopClock")}`;
      case "resultSuggested":
        return `${t("scoringDesk.suggested")} ${resultLines(message.result).join(". ")}.`;
      case "recorded": {
        const done = t("scoringDesk.notice.recorded", {
          what: askedText(message.action),
        });
        const warnings = message.warnings.map((warning) =>
          t(`scoringDesk.warning.${warningKey(warning)}`),
        );
        // The one entry that did nothing: the clock stays at zero.
        const isDone = !message.warnings.includes("START_AFTER_TIME_UP");
        // An ending takes what was left on the clock, and reopening does not give it back.
        const isTimeGone =
          message.action.kind === "reopen" &&
          live.held?.game.mainClock.remainingMs === 0;
        return [
          ...(isDone ? [done] : []),
          ...(isTimeGone ? [t("scoringDesk.reopen.timeGone")] : []),
          ...new Set(warnings),
        ].join(" ");
      }
    }
  };
  const recording = current && (
    <p className={classes.recording}>
      {t("scoringDesk.notice.recording", { what: askedText(current.asked) })}
    </p>
  );
  // Alone, a result has the place to itself. With more to tell, its line is one of them.
  if (
    messages.length === 1 &&
    (first?.kind === "resultSuggested" || first?.kind === "resultWhileRunning")
  ) {
    return (
      <ResultCard message={first} onEnd={onEnd}>
        {recording}
      </ResultCard>
    );
  }
  const isAlert = messages.some(needsLook);
  return (
    <div className={classes.notice} data-alert={isAlert}>
      <p className={classes.text} role={isAlert ? "alert" : "status"}>
        {isAlert && <AlertMark />}
        <span>{messages.map(text).join(" ")}</span>
      </p>
      {recording}
      {failures.length > 0 && (
        <Button
          onClick={() => {
            onDismiss(failures.map(({ entryId }) => entryId));
          }}
        >
          {t("scoringDesk.notice.dismiss")}
        </Button>
      )}
    </div>
  );
}

function warningKey(warning: Warning) {
  switch (warning) {
    case "TIME_SHOWN_OUT_OF_TOLERANCE":
      return "timeShown";
    case "SCORE_BEFORE_START":
      return "scoreBeforeStart";
    case "SCORE_AFTER_LATE_SCORE_WINDOW":
      return "lateScore";
    case "SCORE_AFTER_RESULT":
    case "CLOCK_ACTION_AFTER_RESULT":
    case "SENSHU_AFTER_RESULT":
    case "RESULT_WHILE_DECIDED":
      return "afterResult";
    case "CHUI_OVER_LIMIT":
      return "chuiOverLimit";
    case "HANSOKU_WITHOUT_HANSOKU_CHUI":
      return "hansokuSkipped";
    case "START_AFTER_TIME_UP":
      return "startAfterTimeUp";
    case "RESULT_DIFFERS_FROM_SUGGESTION":
    case "SUGGESTION_DIFFERS_FROM_RESULT":
      return "resultDiffers";
    case "SENSHU_BEFORE_START":
      return "senshuBeforeStart";
    case "SENSHU_WHEN_BOTH_SCORED":
      return "senshuBothScored";
    case "SENSHU_WITHDRAWN_NOT_HELD":
      return "senshuNotHeld";
    case "SENSHU_AFTER_CLOSED":
      return "senshuClosed";
    case "SENSHU_HOLDER_AVOIDING_COMBAT":
    case "SENSHU_HOLDER_WITHOUT_UNOPPOSED_SCORE":
      return "senshuCheck";
    // Raised by nothing this view sends, or left out by the recorder.
    case "CLOCK_REMAINING_OUT_OF_TOLERANCE":
    case "CLOCK_INTERRUPTED":
    case "ASSIGNMENT_AFTER_START":
    case "SETTINGS_CHANGE_AFTER_ENTRIES":
    case "RESULT_BEFORE_START":
    case "FORMAT_COMBINATION":
    case "SUGGESTION_UNAVAILABLE":
    case "HISTORY_INCONSISTENT":
      return "other";
  }
}
