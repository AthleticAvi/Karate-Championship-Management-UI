import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { transition } from "./motionTokens.ts";
import classes from "./SenshuBadge.module.css";

type SenshuBadgeProps = {
  readonly isHeld: boolean;
  /** Whether it was given just now. */
  readonly isNew: boolean;
  readonly isAnimated: boolean;
};

/**
 * Held or not. As it is given it grows into its slot, in CSS, so it shows whatever becomes of
 * Motion, which loads late. As it is withdrawn it shrinks away.
 */
export function SenshuBadge({ isHeld, isNew, isAnimated }: SenshuBadgeProps) {
  const { t } = useTranslation();
  const isReduced = useReducedMotion() === true;
  const label = t("terms.japanese.senshu");
  if (!isAnimated) {
    return isHeld && <div className={classes.badge}>{label}</div>;
  }
  return (
    <AnimatePresence initial={false}>
      {isHeld && (
        <m.div
          key="badge"
          className={classes.badge}
          data-new={isNew}
          // Where it leaves from: without it, a badge found on record would leave from nothing.
          initial={false}
          animate={{ opacity: 1, transform: "scale(1)" }}
          exit={{
            opacity: 0,
            ...(isReduced ? {} : { transform: "scale(0.5)" }),
            transition: transition(
              isReduced ? "--duration-fast" : "--duration-slow",
              "--ease-exit",
            ),
          }}
        >
          {label}
        </m.div>
      )}
    </AnimatePresence>
  );
}
