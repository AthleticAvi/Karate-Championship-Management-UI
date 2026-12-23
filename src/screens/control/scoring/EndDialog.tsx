import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  firstChoice,
  outcomesOf,
  reasonsOf,
  resultOf,
  withOutcome,
  type EndingChoice,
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
  /** At the version the dialog opened on: the result is chosen on that one. */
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
  const [chosen, setChosen] = useState<EndingChoice | undefined>(undefined);
  // Read until something is chosen: the suggestion comes a moment after the time is up.
  const choice = chosen ?? firstChoice(game);
  const result = resultOf(game, choice);
  const reasons = reasonsOf(game, choice.outcome);
  const winner =
    choice.outcome === "AKA" || choice.outcome === "AO"
      ? choice.outcome
      : undefined;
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
                  setChosen(withOutcome(game, outcome));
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
                label: reasonText(reason, winner),
              })),
            ]}
            onChange={(reason) => {
              setChosen({
                ...choice,
                reason: reason === "" ? undefined : reason,
              });
            }}
          />
        )}
        <p className={classes.note}>{t("scoringDesk.end.note")}</p>
        <div className={classes.actions}>
          <Button onClick={onClose}>{t("scoringDesk.end.close")}</Button>
          <Button
            type="submit"
            look="primary"
            aria-disabled={result === undefined}
          >
            {t("scoringDesk.end.submit")}
          </Button>
        </div>
        {onVoid !== undefined && (
          <div className={classes.apart}>
            <Button onClick={onVoid}>{t("scoringDesk.void.open")}</Button>
          </div>
        )}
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
