import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import type { Cue } from "../../business/cues.ts";
import type { SideName } from "../../business/game.ts";
import classes from "./EventBanner.module.css";
import { transition } from "./motionTokens.ts";
import { SideMarker } from "./SideMarker.tsx";
import { Term } from "./Term.tsx";

type EventBannerProps = {
  /** What to name now: one event at a time. */
  readonly cue: Cue | undefined;
  readonly leftSide: SideName;
};

/**
 * Names what just happened, in the row over the clock. An athlete's banner reaches in from the
 * athlete's own edge of the mat to the far end of the clock's block; the referee's words rise out
 * of the block itself.
 */
export function EventBanner({ cue, leftSide }: EventBannerProps) {
  return (
    <div className={classes.slot}>
      {/* custom reaches the one that leaves, whose own props no longer change. */}
      <AnimatePresence initial={false} custom={cue}>
        {cue !== undefined && (
          <Announcement key={cue.entryId} cue={cue} leftSide={leftSide} />
        )}
      </AnimatePresence>
    </div>
  );
}

type AnnouncementProps = {
  readonly cue: Cue;
  readonly leftSide: SideName;
};

function Announcement({ cue, leftSide }: AnnouncementProps) {
  const isReduced = useReducedMotion() === true;
  if (cue.kind === "hajime" || cue.kind === "yame") {
    return (
      <div className={classes.referee}>
        <m.div
          className={classes.band}
          {...(isReduced ? fade() : slideFrom(places.block))}
        >
          <Words cue={cue} />
        </m.div>
      </div>
    );
  }
  const isLeft = cue.side === leftSide;
  return (
    <m.div
      className={isLeft ? classes.left : classes.right}
      data-side={cue.side}
      {...(isReduced
        ? fade()
        : slideFrom(isLeft ? places.left : places.right, cue.side))}
    >
      <SideMarker side={cue.side} />
      <Words cue={cue} />
    </m.div>
  );
}

/** Out of sight: past a side's own edge of the stage, or inside the clock's block. */
const places = {
  left: "translateX(-100%)",
  right: "translateX(100%)",
  block: "translateY(100%)",
} as const;

type Presence = Pick<
  ComponentProps<typeof m.div>,
  "initial" | "animate" | "exit" | "variants"
>;

// One transform string, not x or y, which Motion would run on the main thread.
function slideFrom(transform: string, side?: SideName): Presence {
  const enter = transition("--duration-slow", "--ease-enter");
  return {
    initial: { transform },
    animate: { transform: "translate(0%)", transition: enter },
    exit: "exit",
    variants: {
      // Back where it came from, unless the next one comes from there too and covers it.
      exit: (next: Cue | undefined) =>
        next !== undefined && "side" in next && next.side === side
          ? { opacity: 0, transition: { delay: enter.duration, duration: 0 } }
          : {
              transform,
              transition: transition("--duration-slow", "--ease-exit"),
            },
    },
  };
}

/** For reduced motion: the banner is there, in its color, and moves nothing. */
function fade(): Presence {
  return {
    initial: { opacity: 0 },
    animate: {
      opacity: 1,
      transition: transition("--duration-fast", "--ease-enter"),
    },
    exit: {
      opacity: 0,
      transition: transition("--duration-fast", "--ease-exit"),
    },
  };
}

type WordsProps = {
  readonly cue: Cue;
};

/** The Japanese term and what it means, in the reading order of the language. */
function Words({ cue }: WordsProps) {
  const { t, i18n } = useTranslation();
  const term = termOf(cue);
  return (
    <div className={classes.words} dir={i18n.dir()}>
      <span className={classes.term}>
        <Term text={t(`terms.japanese.${term}`)} />
      </span>
      <Term text={t(`terms.meaning.${meaningOf(term)}`)} weight="plain" />
    </div>
  );
}

function termOf(cue: Cue) {
  switch (cue.kind) {
    case "score":
      return scoreTerms[cue.level];
    case "penalty":
      return penaltyTerms[cue.level];
    case "senshu":
    case "hajime":
    case "yame":
      return cue.kind;
  }
}

/* eslint-disable @typescript-eslint/naming-convention -- the levels as the game spells them */
const scoreTerms = {
  YUKO: "yuko",
  WAZA_ARI: "wazaAri",
  IPPON: "ippon",
} as const;

const penaltyTerms = {
  CHUI: "chui",
  HANSOKU_CHUI: "hansokuChui",
  HANSOKU: "hansoku",
  SHIKKAKU: "shikkaku",
} as const;
/* eslint-enable @typescript-eslint/naming-convention */

// The full translations of a disqualification are sentences; the short word is the one the result
// uses under the clock.
function meaningOf(term: ReturnType<typeof termOf>) {
  return term === "hansoku" || term === "shikkaku" ? "disqualification" : term;
}
