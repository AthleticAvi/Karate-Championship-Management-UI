import { useTranslation } from "react-i18next";
import type { PenaltyStep } from "../../business/scoreboard.ts";
import classes from "./PenaltyLadder.module.css";

/** Every step always there, outlined until it is given and filled from then on. */
export function PenaltyLadder({
  steps,
}: {
  readonly steps: readonly PenaltyStep[];
}) {
  const { t } = useTranslation();
  return (
    <ol className={classes.ladder} dir="auto">
      {steps.map((step) => {
        const label =
          step.mark === "chui"
            ? t("terms.mark.chui", { number: step.number })
            : t(`terms.mark.${step.mark}`);
        return (
          <li key={label} className={classes.step} data-given={step.isGiven}>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
