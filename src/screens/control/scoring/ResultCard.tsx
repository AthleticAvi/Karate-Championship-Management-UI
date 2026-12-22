import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DeskMessage } from "../../../business/desk.ts";
import type { SideName } from "../../../business/game.ts";
import { SideMarker } from "../../shared/SideMarker.tsx";
import { AlertMark } from "../AlertMark.tsx";
import { Button } from "../Button.tsx";
import classes from "./ResultCard.module.css";
import { isOut, otherSide, useAskedText } from "./useAskedText.tsx";

type ResultCardProps = {
  readonly message: Extract<
    DeskMessage,
    { readonly kind: "resultSuggested" | "resultWhileRunning" }
  >;
  readonly onEnd: () => void;
  /** What is being recorded, over the card so that it moves nothing. */
  readonly children?: ReactNode;
};

/** The result the system suggests: to stop the clock for, then to end the bout with. */
export function ResultCard({ message, onEnd, children }: ResultCardProps) {
  const { t } = useTranslation();
  const { resultLines, whyStop } = useAskedText();
  if (message.kind === "resultWhileRunning") {
    return (
      <div className={classes.card} data-alert="true">
        <span className={classes.mark}>
          <AlertMark />
        </span>
        <p className={classes.stop} role="alert">
          <span>{whyStop(message.result, message.leadPoints)}</span>{" "}
          <span>{t("scoringDesk.notice.stopClock")}</span>
        </p>
        <div className={classes.over}>{children}</div>
      </div>
    );
  }
  const { winner, reason } = message.result;
  const [who, why] = resultLines(message.result);
  return (
    <div className={classes.card}>
      <div className={classes.lines} role="status">
        <div className={classes.label}>
          {t("scoringDesk.suggested")}
          <div className={classes.over}>{children}</div>
        </div>
        <p className={classes.who}>
          {winner !== undefined && <Badge side={winner} />}
          <span>{who}</span>
        </p>
        {why !== undefined && (
          <p className={classes.why}>
            {winner !== undefined && isOut(reason) && (
              <Badge side={otherSide(winner)} />
            )}
            <span>{why}</span>
          </p>
        )}
      </div>
      <Button look="primary" onClick={onEnd}>
        {t("scoringDesk.end.open")}
      </Button>
    </div>
  );
}

/** The side's shape on its color, as everywhere. */
function Badge({ side }: { readonly side: SideName }) {
  return (
    <span className={classes.badge} data-side={side}>
      <SideMarker side={side} />
    </span>
  );
}
