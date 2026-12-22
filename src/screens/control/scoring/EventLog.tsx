import { useTranslation } from "react-i18next";
import type { Press } from "../../../business/boutAction.ts";
import { isOver } from "../../../business/boutAction.ts";
import { boutLog } from "../../../business/boutLog.ts";
import type { Game, SideName } from "../../../business/game.ts";
import { toMinutesAndSeconds } from "../../../business/mainClock.ts";
import type { Settings } from "../../../business/settings.ts";
import { formatNumber } from "../../shared/digits.ts";
import { SideMarker } from "../../shared/SideMarker.tsx";
import { UndoMark } from "../UndoMark.tsx";
import { EntryTerm } from "./EntryTerm.tsx";
import classes from "./EventLog.module.css";
import { PressButton } from "./PressButton.tsx";
import { sideKey, useAskedText } from "./useAskedText.tsx";

type EventLogProps = {
  readonly side: SideName;
  readonly game: Game;
  readonly digits: Settings["digits"];
  readonly onPress: (press: Press) => void;
};

/** What one athlete was given, newest first, each with its own way back. */
export function EventLog({ side, game, digits, onPress }: EventLogProps) {
  const { t } = useTranslation();
  const { entryText } = useAskedText();
  const entries = boutLog(game).filter(({ content }) => content.side === side);
  const over = isOver(game);
  if (entries.length === 0) {
    return <p className={classes.empty}>{t("scoringDesk.log.empty")}</p>;
  }
  return (
    <ol
      className={classes.log}
      aria-label={t("scoringDesk.log.title", {
        side: t(`terms.meaning.${sideKey(side)}`),
      })}
    >
      {entries.map(({ entryId, content, isCancelled, clockRemainingMs }) => (
        <li
          key={entryId}
          className={classes.entry}
          data-side={content.side}
          data-cancelled={isCancelled}
        >
          <span className={classes.side}>
            <SideMarker side={content.side} />
          </span>
          <span className={classes.what}>
            <EntryTerm content={content} />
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
                look="clear"
                label={t("scoringDesk.undoEntry", {
                  entry: entryText(content),
                })}
                onPress={onPress}
              >
                <span className={classes.undo}>
                  <UndoMark />
                  {t("scoringDesk.undo")}
                </span>
              </PressButton>
            )
          )}
        </li>
      ))}
    </ol>
  );
}

function clockTime(remainingMs: number, digits: Settings["digits"]): string {
  const { minutes, seconds } = toMinutesAndSeconds(remainingMs);
  return `${formatNumber(minutes, digits)}:${formatNumber(seconds, digits, 2)}`;
}
