import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { transition } from "./motionTokens.ts";
import classes from "./SenshuBadge.module.css";

type SenshuBadgeProps = {
  readonly isHeld: boolean;
  readonly isAnimated: boolean;
};

/** Held or not. As it is given it grows into its slot, and as it is withdrawn it shrinks away. */
export function SenshuBadge({ isHeld, isAnimated }: SenshuBadgeProps) {
  const { t } = useTranslation();
  const isReduced = useReducedMotion() === true;
  const label = t("terms.japanese.senshu");
  if (!isAnimated) {
    return isHeld && <div className={classes.badge}>{label}</div>;
  }
  const away = isReduced
    ? { opacity: 0 }
    : { opacity: 0, transform: "scale(0.5)" };
  const duration = isReduced ? "--duration-fast" : "--duration-slow";
  return (
    <AnimatePresence initial={false}>
      {isHeld && (
        <m.div
          key="badge"
          className={classes.badge}
          initial={away}
          animate={{
            opacity: 1,
            transform: "scale(1)",
            transition: transition(duration, "--ease-enter"),
          }}
          exit={{ ...away, transition: transition(duration, "--ease-exit") }}
        >
          {label}
        </m.div>
      )}
    </AnimatePresence>
  );
}
