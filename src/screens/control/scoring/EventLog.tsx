import { useTranslation } from "react-i18next";
import type { BlockedReason, Press } from "../../../business/boutAction.ts";
import { isOver } from "../../../business/boutAction.ts";
import { boutLog, type EntryContent } from "../../../business/boutLog.ts";
import type { Game } from "../../../business/game.ts";
import { toMinutesAndSeconds } from "../../../business/mainClock.ts";
import type { Settings } from "../../../business/settings.ts";
import { formatNumber } from "../../shared/digits.ts";
import { SideMarker } from "../../shared/SideMarker.tsx";
import { Term } from "../../shared/Term.tsx";
import classes from "./EventLog.module.css";
import { PressButton } from "./PressButton.tsx";
import {
  penaltyKey,
  scoreKey,
  sideKey,
  useAskedText,
} from "./useAskedText.tsx";

type EventLogProps = {
  readonly game: Game;
  readonly digits: Settings["digits"];
  readonly onPress: (press: Press) => void;
  readonly onBlocked: (reason: BlockedReason) => void;
};

/** What was recorded, newest first, each with its own way back. */
export function EventLog({ game, digits, onPress, onBlocked }: EventLogProps) {
  const { t } = useTranslation();
  const { entryText } = useAskedText();
  const entries = boutLog(game);
  const over = isOver(game);
  if (entries.length === 0) {
    return <p className={classes.empty}>{t("scoringDesk.log.empty")}</p>;
  }
  return (
    <ol className={classes.log} aria-label={t("scoringDesk.log.title")}>
      {entries.map(({ entryId, content, isCancelled, clockRemainingMs }) => (
        <li
          key={entryId}
          className={classes.entry}
          data-side={content.side}
          data-cancelled={isCancelled}
        >
          <span className={classes.side}>
            <SideMarker side={content.side} />
            <Term text={t(`terms.japanese.${sideKey(content.side)}`)} />
          </span>
          <span className={classes.what}>
            <What content={content} />
          </span>
          {clockRemainingMs !== undefined && (
            <span className={classes.time} dir="ltr">
              {clockTime(clockRemainingMs, digits)}
            </span>
          )}
          {isCancelled ? (
            <span className={classes.cancelled}>
              {t("scoringDesk.log.cancelled")}
            </span>
          ) : (
            !over && (
              <PressButton
                press={{ kind: "cancel", entryId }}
                look="quiet"
                label={t("scoringDesk.log.cancelEntry", {
                  entry: entryText(content),
                })}
                onPress={onPress}
                onBlocked={onBlocked}
              >
                {t("scoringDesk.log.cancel")}
              </PressButton>
            )
          )}
        </li>
      ))}
    </ol>
  );
}

/** The Japanese term, and what was done with it where the term alone does not say. */
function What({ content }: { readonly content: EntryContent }) {
  const { t } = useTranslation();
  switch (content.kind) {
    case "score":
      return <Term text={t(`terms.japanese.${scoreKey(content.level)}`)} />;
    case "penalty":
      return <Term text={t(`terms.japanese.${penaltyKey(content.level)}`)} />;
    case "senshu":
      return (
        <>
          <Term text={t("terms.japanese.senshu")} />
          <Term
            text={t(
              content.change === "AWARDED"
                ? "scoringDesk.award"
                : "scoringDesk.withdraw",
            )}
            weight="plain"
          />
        </>
      );
  }
}

function clockTime(remainingMs: number, digits: Settings["digits"]): string {
  const { minutes, seconds } = toMinutesAndSeconds(remainingMs);
  return `${formatNumber(minutes, digits)}:${formatNumber(seconds, digits, 2)}`;
}
