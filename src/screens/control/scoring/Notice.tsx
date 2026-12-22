import { useTranslation } from "react-i18next";
import {
  deskNotice,
  type Asked,
  type Desk,
  type DeskNotice,
  type Warning,
} from "../../../business/desk.ts";
import type { LiveGame } from "../../../business/liveGame.ts";
import { AlertMark } from "../AlertMark.tsx";
import { Button } from "../Button.tsx";
import classes from "./Notice.module.css";
import { useAskedText } from "./useAskedText.tsx";

type NoticeProps = {
  readonly desk: Desk;
  readonly live: LiveGame;
  readonly onDismiss: (entryIds: readonly string[]) => void;
};

/** What became of the last press, in a place always kept for it. */
export function Notice({ desk, live, onDismiss }: NoticeProps) {
  const { t } = useTranslation();
  const { askedText } = useAskedText();
  const notice = deskNotice(desk, live);
  const [current] = desk.pending;
  const texts = (all: readonly { readonly asked: Asked }[]) =>
    new Intl.ListFormat(document.documentElement.lang, {
      type: "conjunction",
    }).format(all.map(({ asked }) => askedText(asked)));

  const text = () => {
    switch (notice?.kind) {
      case "failed":
        return [
          // First: it is the newest, and the last of the others ends with no full stop.
          ...(notice.blocked === undefined
            ? []
            : [t(`scoringDesk.blocked.${notice.blocked}`)]),
          ...notice.groups.map(({ kind, failures }) =>
            t(`scoringDesk.notice.${kind}`, { what: texts(failures) }),
          ),
        ].join(" ");
      case "blocked":
        return t(`scoringDesk.blocked.${notice.reason}`);
      case "clockInterrupted":
        return t("scoringDesk.notice.clockInterrupted");
      case "recorded": {
        const done = t("scoringDesk.notice.recorded", {
          what: askedText(notice.action),
        });
        const warnings = notice.warnings.map((warning) =>
          t(`scoringDesk.warning.${warningKey(warning)}`),
        );
        // The one entry that did nothing: the clock stays at zero.
        const isDone = !notice.warnings.includes("START_AFTER_TIME_UP");
        // An ending takes what was left on the clock, and reopening does not give it back.
        const isTimeGone =
          notice.action.kind === "reopen" &&
          live.held?.game.mainClock.remainingMs === 0;
        return [
          ...(isDone ? [done] : []),
          ...(isTimeGone ? [t("scoringDesk.reopen.timeGone")] : []),
          ...new Set(warnings),
        ].join(" ");
      }
      case undefined:
        return undefined;
    }
  };
  const isAlert = notice !== undefined && needsLook(notice);
  return (
    <div className={classes.notice} data-alert={isAlert}>
      <p className={classes.text} role={isAlert ? "alert" : "status"}>
        {isAlert && <AlertMark />}
        <span>{text()}</span>
      </p>
      {current !== undefined && (
        <p className={classes.recording}>
          {t("scoringDesk.notice.recording", {
            what: askedText(current.asked),
          })}
        </p>
      )}
      {notice?.kind === "failed" && (
        <Button
          onClick={() => {
            onDismiss(
              notice.groups.flatMap(({ failures }) =>
                failures.map(({ entryId }) => entryId),
              ),
            );
          }}
        >
          {t("scoringDesk.notice.dismiss")}
        </Button>
      )}
    </div>
  );
}

function needsLook(notice: DeskNotice): boolean {
  return notice.kind !== "recorded" || notice.warnings.length > 0;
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
