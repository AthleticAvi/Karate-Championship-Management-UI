import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { transition } from "./motionTokens.ts";
import { Term } from "./Term.tsx";

type WinnerWordProps = {
  /** Whether the result was announced just now, not found on record. */
  readonly isNew: boolean;
  readonly place: "left" | "right";
};

/** The word winner. As the result is announced, it comes in from the winner's own edge. */
export function WinnerWord({ isNew, place }: WinnerWordProps) {
  const { t } = useTranslation();
  const isReduced = useReducedMotion() === true;
  const from = place === "left" ? "translateX(-100%)" : "translateX(100%)";
  return (
    <m.div
      initial={isNew && !isReduced && { opacity: 0, transform: from }}
      animate={{
        opacity: 1,
        transform: "translateX(0%)",
        transition: transition("--duration-slow", "--ease-enter"),
      }}
    >
      <Term text={t("terms.meaning.winner")} />
    </m.div>
  );
}
