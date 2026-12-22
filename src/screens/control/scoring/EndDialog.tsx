import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  firstChoice,
  outcomesOf,
  reasonsOf,
  resultOf,
  withOutcome,
  type EndingOutcome,
} from "../../../business/ending.ts";
import type { Game, Result, SideName } from "../../../business/game.ts";
import { SideMarker } from "../../shared/SideMarker.tsx";
import { Term } from "../../shared/Term.tsx";
import { Button } from "../Button.tsx";
import { SelectField } from "../SelectField.tsx";
import { Dialog } from "./Dialog.tsx";
import classes from "./Dialog.module.css";
import { sideKey, useAskedText } from "./useAskedText.tsx";

type EndDialogProps = {
  /** As it stood when the dialog opened: the result is chosen on this version. */
  readonly game: Game;
  readonly sides: readonly SideName[];
  readonly onEnd: (result: Result) => void;
  /** Closes the bout without a result instead; absent for a role that may not. */
  readonly onVoid: (() => void) | undefined;
  readonly onClose: () => void;
};

/** Asks who won and why, starting from what the backend suggests. */
export function EndDialog({
  game,
  sides,
  onEnd,
  onVoid,
  onClose,
}: EndDialogProps) {
  const { t } = useTranslation();
  const { reasonText } = useAskedText();
  const [choice, setChoice] = useState(() => firstChoice(game));
  const result = resultOf(game, choice);
  const reasons = reasonsOf(game, choice.outcome);
  return (
    <Dialog title={t("scoringDesk.end.title")} onClose={onClose}>
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (result !== undefined) {
            onEnd(result);
            onClose();
          }
        }}
      >
        <fieldset className={classes.choices}>
          <legend className={classes.legend}>
            {t("scoringDesk.end.winner")}
          </legend>
          {outcomesOf(game, sides).map((outcome) => (
            <label key={outcome} className={classes.choice} data-side={outcome}>
              <input
                type="radio"
                name="outcome"
                checked={choice.outcome === outcome}
                onChange={() => {
                  setChoice(withOutcome(game, outcome));
                }}
              />
              <Outcome game={game} outcome={outcome} />
            </label>
          ))}
        </fieldset>
        {reasons.length > 1 && (
          <SelectField
            label={t("scoringDesk.end.reason")}
            value={choice.reason ?? ""}
            options={[
              ...(choice.reason === undefined
                ? [
                    {
                      value: "" as const,
                      label: t("scoringDesk.end.chooseReason"),
                    },
                  ]
                : []),
              ...reasons.map((reason) => ({
                value: reason,
                label: reasonText(reason),
              })),
            ]}
            onChange={(reason) => {
              setChoice({
                ...choice,
                reason: reason === "" ? undefined : reason,
              });
            }}
          />
        )}
        <p className={classes.note}>{t("scoringDesk.end.note")}</p>
        <div className={classes.actions}>
          {onVoid !== undefined && (
            <span className={classes.apart}>
              <Button onClick={onVoid}>{t("scoringDesk.void.open")}</Button>
            </span>
          )}
          <Button onClick={onClose}>{t("scoringDesk.end.close")}</Button>
          <Button
            type="submit"
            look="primary"
            aria-disabled={result === undefined}
          >
            {t("scoringDesk.end.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

type OutcomeProps = {
  readonly game: Game;
  readonly outcome: EndingOutcome;
};

function Outcome({ game, outcome }: OutcomeProps) {
  const { t } = useTranslation();
  switch (outcome) {
    case "DRAW":
      return t("scoringDesk.end.draw");
    case "NONE":
      return t("scoringDesk.end.noWinner");
    case "AKA":
    case "AO": {
      const key = sideKey(outcome);
      return (
        <>
          <SideMarker side={outcome} />
          <Term text={t(`terms.japanese.${key}`)} />
          <span className={classes.name} dir="auto">
            {game[key].athlete?.name ?? t(`terms.meaning.${key}`)}
          </span>
        </>
      );
    }
  }
}
