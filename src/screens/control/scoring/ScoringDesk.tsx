import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Game } from "../../../business/game.ts";
import { isOver, whyNotSettled } from "../../../business/boutAction.ts";
import { undoTarget } from "../../../business/boutLog.ts";
import type { LiveGame } from "../../../business/liveGame.ts";
import type { Settings } from "../../../business/settings.ts";
import { Scoreboard } from "../../shared/Scoreboard.tsx";
import { sidesFromLeft } from "../../shared/sides.ts";
import { Button } from "../Button.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { EndDialog } from "./EndDialog.tsx";
import { EventLog } from "./EventLog.tsx";
import { Notice } from "./Notice.tsx";
import type { OpenDisplay, ScoredBout } from "./ports.ts";
import { PressButton } from "./PressButton.tsx";
import classes from "./ScoringDesk.module.css";
import { SetTimeDialog } from "./SetTimeDialog.tsx";
import { SideDesk } from "./SideDesk.tsx";
import { TimerStrip } from "./TimerStrip.tsx";
import { VoidDialog } from "./VoidDialog.tsx";
import { useAskedText } from "./useAskedText.tsx";
import { useScoringKeys } from "./useScoringKeys.tsx";

type ScoringDeskProps = {
  readonly bout: ScoredBout;
  readonly settings: Settings;
  readonly canVoid: boolean;
  readonly openDisplay: OpenDisplay;
  readonly onAnother: () => void;
};

/** The bout being scored: everything on it can be seen, done and undone from here. */
export function ScoringDesk({
  bout,
  settings,
  canVoid,
  openDisplay,
  onAnother,
}: ScoringDeskProps) {
  const { t } = useTranslation();
  const live = useSyncExternalStore(bout.game.subscribe, bout.game.getSnapshot);
  // The bout stays open while another view is shown, where an athlete may have been renamed.
  const { reload } = bout;
  useEffect(() => {
    reload();
  }, [reload]);
  const { held, connection } = live;
  if (held === undefined || connection === "notFound") {
    return (
      <div className={classes.waiting}>
        {connection === "connecting" ? (
          <p role="status">{t("scoringDesk.loading")}</p>
        ) : (
          <ProblemNotice>
            {t(
              connection === "notFound"
                ? "scoringDesk.gone"
                : "scoringDesk.notOpened",
            )}
          </ProblemNotice>
        )}
        <div>
          <Button onClick={onAnother}>{t("scoringDesk.another")}</Button>
        </div>
      </div>
    );
  }
  return (
    <OpenDesk
      bout={bout}
      live={live}
      game={held.game}
      settings={settings}
      canVoid={canVoid}
      openDisplay={openDisplay}
      onAnother={onAnother}
    />
  );
}

/** A question open over the view, with the game as it stood when it was asked. */
type Question = {
  readonly kind: "setTime" | "end" | "void";
  readonly game: Game;
  readonly timeShownMs: number;
};

type OpenDeskProps = ScoringDeskProps & {
  readonly live: LiveGame;
  readonly game: Game;
};

function OpenDesk({
  bout,
  live,
  game,
  settings,
  canVoid,
  openDisplay,
  onAnother,
}: OpenDeskProps) {
  const { t } = useTranslation();
  const { entryText } = useAskedText();
  const desk = useSyncExternalStore(bout.desk.subscribe, bout.desk.getSnapshot);
  const [question, setQuestion] = useState<Question | undefined>(undefined);
  const [isDisplayBlocked, setDisplayBlocked] = useState(false);
  useScoringKeys(bout.press, question === undefined);
  const [left, right] = sidesFromLeft(settings.leftSide);
  const target = undoTarget(game);
  const shared = {
    game,
    digits: settings.digits,
    onPress: bout.press,
    onBlocked: bout.block,
  };
  const ask = async (kind: Question["kind"]) => {
    // What is on its way changes the version the answer is chosen on.
    await bout.settled();
    const settledGame = bout.game.getSnapshot().held?.game ?? game;
    const clock = bout.mainClock.getSnapshot();
    const whyNot = whyNotSettled(settledGame, clock?.isRunning === true);
    if (whyNot !== undefined) {
      bout.block(whyNot);
      return;
    }
    setQuestion({
      kind,
      game: settledGame,
      timeShownMs: clock?.remainingMs ?? 0,
    });
  };
  const close = () => {
    setQuestion(undefined);
  };
  return (
    <div className={classes.desk}>
      <div className={classes.board} dir="ltr">
        <TimerStrip
          game={game}
          connection={live.connection}
          clock={bout.mainClock}
          settings={settings}
          onPress={bout.press}
          onBlocked={bout.block}
          onSetTime={() => void ask("setTime")}
          onEnd={() => void ask("end")}
          onAnother={onAnother}
        />
        <SideDesk {...shared} side={left} place="left" />
        {/* The halves say all of it, so it is a picture to a screen reader. */}
        <div
          className={classes.preview}
          role="img"
          aria-label={t("scoringDesk.preview")}
        >
          <Scoreboard followed={bout} settings={settings} />
        </div>
        <SideDesk {...shared} side={right} place="right" />
      </div>
      <div className={classes.bar}>
        <div className={classes.undo}>
          <PressButton
            press={{ kind: "undo" }}
            look="quiet"
            isOff={isOver(game) || target === undefined}
            onPress={bout.press}
            onBlocked={bout.block}
          >
            {target === undefined
              ? t("scoringDesk.undo")
              : t("scoringDesk.undoEntry", {
                  entry: entryText(target.content),
                })}
          </PressButton>
        </div>
        <Notice
          desk={desk}
          live={live}
          isDisplayBlocked={isDisplayBlocked}
          onDismiss={bout.dismiss}
        />
        <Button
          onClick={() => {
            setDisplayBlocked(!openDisplay());
          }}
        >
          {t("scoringDesk.openDisplay")}
        </Button>
      </div>
      <div className={classes.log}>
        <EventLog {...shared} />
      </div>
      {question?.kind === "setTime" && (
        <SetTimeDialog
          remainingMs={question.timeShownMs}
          onSet={(remainingMs) => {
            bout.record({
              kind: "setTime",
              remainingMs,
              timeShownMs: question.timeShownMs,
              expectedVersion: question.game.version,
            });
          }}
          onClose={close}
        />
      )}
      {question?.kind === "end" && (
        <EndDialog
          // The same version read later knows more, such as that the time is up.
          game={game.version === question.game.version ? game : question.game}
          sides={[left, right]}
          onEnd={(result) => {
            bout.record({
              kind: "end",
              result,
              timeShownMs: question.timeShownMs,
              expectedVersion: question.game.version,
            });
          }}
          onVoid={
            canVoid
              ? () => {
                  setQuestion({ ...question, kind: "void" });
                }
              : undefined
          }
          onClose={close}
        />
      )}
      {question?.kind === "void" && (
        <VoidDialog
          onVoid={(reason) => {
            bout.record({
              kind: "void",
              reason,
              expectedVersion: question.game.version,
            });
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
