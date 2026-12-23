import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Press } from "../../../business/boutAction.ts";
import {
  canReopen,
  isOver,
  whyNotSettled,
} from "../../../business/boutAction.ts";
import {
  isClockInterrupted,
  isLeftRunning,
  nextClockPress,
  type Desk,
} from "../../../business/desk.ts";
import type { Game } from "../../../business/game.ts";
import { keysOf } from "../../../business/keyMap.ts";
import type { Connection } from "../../../business/liveGame.ts";
import {
  isNearEnd,
  type MainClock as Clock,
} from "../../../business/mainClock.ts";
import type { Settings } from "../../../business/settings.ts";
import type { ReadableStore } from "../../../data/store.ts";
import { MainClock } from "../../shared/MainClock.tsx";
import { Button } from "../Button.tsx";
import { PressButton } from "./PressButton.tsx";
import classes from "./TimerStrip.module.css";

type TimerStripProps = {
  readonly game: Game;
  readonly connection: Connection;
  readonly clock: ReadableStore<Clock | undefined>;
  readonly desk: Desk;
  readonly settings: Settings;
  readonly onPress: (press: Press) => void;
  readonly onExtraClick: () => void;
  readonly onSetTime: () => void;
  /** Whether the suggested result offers to end the bout, and so holds the main button. */
  readonly isEndBelow: boolean;
  readonly onEnd: () => void;
  /** Absent for a role that may not. */
  readonly onReopen: (() => void) | undefined;
  readonly onAnother: () => void;
};

/** Where the bout stands, its clock, and the one main action of the moment. */
export function TimerStrip({
  game,
  connection,
  clock,
  desk,
  settings,
  onPress,
  onExtraClick,
  onSetTime,
  isEndBelow,
  onEnd,
  onReopen,
  onAnother,
}: TimerStripProps) {
  const { t } = useTranslation();
  // Primitive snapshots: the clock changes every frame, these only now and then.
  const isRunning = useSyncExternalStore(
    clock.subscribe,
    () => clock.getSnapshot()?.isRunning ?? false,
  );
  const isNear = useSyncExternalStore(clock.subscribe, () => {
    const now = clock.getSnapshot();
    return (
      now !== undefined &&
      isNearEnd(game.status, now.remainingMs, settings.nearEndMs)
    );
  });
  const isTimeFirst = !isRunning && isClockInterrupted(desk, game);
  const main = mainAction(game, isRunning, isTimeFirst);
  const next = nextClockPress(desk, game, isRunning);
  const whyNot = whyNotSettled(game, isRunning);
  const state = stateKey(game, isRunning);

  const nearEnd = t("scoringDesk.nearEnd");
  const detail = () => {
    if (connection === "interrupted") {
      return t("scoringDesk.reconnecting");
    }
    if (isOver(game) && canReopen(game) && onReopen === undefined) {
      return t("scoringDesk.reopen.adminOnly");
    }
    return isNear && game.status === "FIGHTING" ? nearEnd : undefined;
  };

  return (
    <div className={classes.strip}>
      <div className={classes.state}>
        <p
          className={classes.word}
          data-stopped={game.status === "FIGHTING" && !isRunning}
        >
          <bdi>{t(state)}</bdi>
        </p>
        <p className={classes.detail} data-near-end={detail() === nearEnd}>
          {/* Its own direction, not the strip's: the full stop belongs at its end. */}
          <bdi>{detail()}</bdi>
        </p>
      </div>
      <div className={classes.clock}>
        <div className={classes.digits} dir="ltr">
          <MainClock clock={clock} status={game.status} settings={settings} />
        </div>
        <div className={classes.start}>
          <PressButton
            press={{ kind: "clock" }}
            keys={keysOf({ kind: "clock" }, settings.leftSide)}
            look={main === "clock" ? "primary" : "quiet"}
            size="large"
            isOff={
              whyNot === "boutOver" || (isTimeFirst && next === "startClock")
            }
            onPress={onPress}
            onExtraClick={() => {
              // Perhaps meant to stop it.
              if (isLeftRunning(desk, game, isRunning)) {
                onExtraClick();
              }
            }}
          >
            {t(
              next === "pauseClock"
                ? "scoringDesk.clock.stop"
                : "scoringDesk.clock.start",
            )}
          </PressButton>
        </div>
        <Button
          look={main === "setTime" ? "primary" : "quiet"}
          aria-disabled={whyNot !== undefined}
          onClick={onSetTime}
        >
          {t("scoringDesk.clock.set")}
        </Button>
      </div>
      <div className={classes.end}>
        {canReopen(game) && onReopen !== undefined ? (
          <Button
            look={main === "end" ? "primary" : "quiet"}
            onClick={onReopen}
          >
            <bdi>{t("scoringDesk.reopen.open")}</bdi>
          </Button>
        ) : (
          <Button
            look={main === "end" && !isEndBelow ? "primary" : "quiet"}
            aria-disabled={whyNot !== undefined}
            onClick={onEnd}
          >
            {t("scoringDesk.end.open")}
          </Button>
        )}
        <Button
          look={main === "another" ? "primary" : "quiet"}
          aria-disabled={isRunning}
          onClick={onAnother}
        >
          {t("scoringDesk.another")}
        </Button>
      </div>
    </div>
  );
}

/** What the view is for right now, so only one button stands out. */
function mainAction(
  { status, suggestedResult }: Game,
  isRunning: boolean,
  isTimeFirst: boolean,
): "clock" | "setTime" | "end" | "another" {
  switch (status) {
    case "APPROVED":
    case "VOIDED":
      return "another";
    case "TIME_UP":
    case "DECIDED":
      return "end";
    case "NOT_STARTED":
    case "FIGHTING":
      if (suggestedResult !== undefined && !isRunning) {
        return "end";
      }
      return isTimeFirst ? "setTime" : "clock";
  }
}

function stateKey({ status }: Game, isRunning: boolean) {
  switch (status) {
    case "NOT_STARTED":
      return "scoringDesk.state.notStarted";
    case "FIGHTING":
      return isRunning
        ? "scoringDesk.state.running"
        : "scoringDesk.state.stopped";
    case "TIME_UP":
      return "scoreboard.timeUp";
    case "DECIDED":
      return "scoringDesk.state.decided";
    case "APPROVED":
      return "scoringDesk.state.approved";
    case "VOIDED":
      return "scoreboard.voided";
  }
}
