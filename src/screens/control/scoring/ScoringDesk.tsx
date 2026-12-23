import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Game } from "../../../business/game.ts";
import { canReopen, whyNotSettled } from "../../../business/boutAction.ts";
import { deskMessages } from "../../../business/desk.ts";
import type { LiveGame } from "../../../business/liveGame.ts";
import type { Settings } from "../../../business/settings.ts";
import { Scoreboard } from "../../shared/Scoreboard.tsx";
import { sidesFromLeft } from "../../shared/sides.ts";
import { Button } from "../Button.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { AddTime } from "./AddTime.tsx";
import { EndDialog } from "./EndDialog.tsx";
import { EventLog } from "./EventLog.tsx";
import { LostKeys } from "./LostKeys.tsx";
import { Notice } from "./Notice.tsx";
import type { OpenDisplay, ScoredBout } from "./ports.ts";
import { ReasonDialog } from "./ReasonDialog.tsx";
import classes from "./ScoringDesk.module.css";
import { SetTimeDialog } from "./SetTimeDialog.tsx";
import { SideDesk } from "./SideDesk.tsx";
import { TimerStrip } from "./TimerStrip.tsx";
import { useScoringKeys } from "./useScoringKeys.tsx";

type ScoringDeskProps = {
  readonly bout: ScoredBout;
  readonly settings: Settings;
  readonly canOverrule: boolean;
  readonly openDisplay: OpenDisplay;
  readonly onAnother: () => void;
};

/** The bout being scored: everything on it can be seen, done and undone from here. */
export function ScoringDesk({
  bout,
  settings,
  canOverrule,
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
      canOverrule={canOverrule}
      openDisplay={openDisplay}
      onAnother={onAnother}
    />
  );
}

/** A question open over the view, with the game as it stood when it was asked. */
type Question = {
  readonly kind: "setTime" | "end" | "void" | "reopen";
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
  canOverrule,
  openDisplay,
  onAnother,
}: OpenDeskProps) {
  const { t, i18n } = useTranslation();
  const desk = useSyncExternalStore(bout.desk.subscribe, bout.desk.getSnapshot);
  const [question, setQuestion] = useState<Question | undefined>(undefined);
  useScoringKeys(bout.press, question === undefined, settings.leftSide);
  const messages = deskMessages(desk, live);
  const [left, right] = sidesFromLeft(settings.leftSide);
  const shared = {
    game,
    digits: settings.digits,
    onPress: bout.press,
  };
  const ask = async (kind: Question["kind"]) => {
    // What is on its way changes the version the answer is chosen on.
    await bout.settled();
    const settledGame = bout.game.getSnapshot().held?.game ?? game;
    const clock = bout.mainClock.getSnapshot();
    if (kind === "reopen") {
      // Reopened elsewhere meanwhile, its button has gone too.
      if (canReopen(settledGame)) {
        setQuestion({ kind, game: settledGame, timeShownMs: 0 });
      }
      return;
    }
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
      <LostKeys />
      <div className={classes.board} dir="ltr">
        <TimerStrip
          game={game}
          connection={live.connection}
          clock={bout.mainClock}
          desk={desk}
          settings={settings}
          onPress={bout.press}
          onExtraClick={() => {
            bout.block("doubleClick");
          }}
          onSetTime={() => void ask("setTime")}
          isEndBelow={messages[0]?.kind === "resultSuggested"}
          onEnd={() => void ask("end")}
          onReopen={canOverrule ? () => void ask("reopen") : undefined}
          onAnother={() => void bout.leave(onAnother)}
        />
        <SideDesk {...shared} side={left} leftSide={left} />
        {/* The halves say all of it, so it is a picture to a screen reader. */}
        <div
          className={classes.preview}
          role="img"
          aria-label={t("scoringDesk.preview")}
        >
          <Scoreboard followed={bout} settings={settings} />
        </div>
        <div className={classes.addTime} dir={i18n.dir()}>
          <AddTime game={game} desk={desk} onPress={bout.press} />
        </div>
        <SideDesk {...shared} side={right} leftSide={left} />
      </div>
      {/* Under each athlete, what they were given. */}
      <div className={classes.foot} dir="ltr">
        <div className={classes.log} dir={i18n.dir()}>
          <EventLog {...shared} side={left} />
        </div>
        <div className={classes.messages} dir={i18n.dir()}>
          <Notice
            desk={desk}
            messages={messages}
            live={live}
            onDismiss={bout.dismiss}
            onEnd={() => void ask("end")}
          />
          <Button
            onClick={() => {
              if (!openDisplay()) {
                bout.block("displayBlocked");
              }
            }}
          >
            {t("scoringDesk.openDisplay")}
          </Button>
        </div>
        <div className={classes.log} dir={i18n.dir()}>
          <EventLog {...shared} side={right} />
        </div>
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
            canOverrule
              ? () => {
                  setQuestion({ ...question, kind: "void" });
                }
              : undefined
          }
          onClose={close}
        />
      )}
      {(question?.kind === "void" || question?.kind === "reopen") && (
        <ReasonDialog
          kind={question.kind}
          onSubmit={(reason) => {
            const { version: expectedVersion, status } = question.game;
            bout.record(
              question.kind === "void"
                ? { kind: "void", reason, expectedVersion }
                : {
                    kind: "reopen",
                    reason,
                    isApproved: status === "APPROVED",
                    expectedVersion,
                  },
            );
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
