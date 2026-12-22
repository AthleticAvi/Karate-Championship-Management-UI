import { useTranslation } from "react-i18next";
import { isOver, type Press } from "../../../business/boutAction.ts";
import { isClockInterrupted, type Desk } from "../../../business/desk.ts";
import type { Game } from "../../../business/game.ts";
import classes from "./AddTime.module.css";
import { PressButton } from "./PressButton.tsx";

type AddTimeProps = {
  readonly game: Game;
  readonly desk: Desk;
  readonly onPress: (press: Press) => void;
};

/** Puts time back on the clock, in the steps the backend offers, whether it runs or not. */
export function AddTime({ game, desk, onPress }: AddTimeProps) {
  const { t } = useTranslation();
  const isOff = isOver(game) || isClockInterrupted(desk, game);
  const title = t("scoringDesk.clock.add");
  return (
    <div className={classes.row} role="group" aria-label={title}>
      <span aria-hidden="true">{title}</span>
      {game.addTimeStepsMs.map((amountMs) => (
        <PressButton
          key={amountMs}
          press={{ kind: "addTime", amountMs }}
          look="quiet"
          isOff={isOff}
          onPress={onPress}
        >
          {t("scoringDesk.clock.addSeconds", { seconds: amountMs / 1000 })}
        </PressButton>
      ))}
    </div>
  );
}
