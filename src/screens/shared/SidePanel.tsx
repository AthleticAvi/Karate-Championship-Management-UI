import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { freshCue, type Cues } from "../../business/cues.ts";
import type { Game, SideName } from "../../business/game.ts";
import { penaltySteps, standing, whyOut } from "../../business/scoreboard.ts";
import type { Settings } from "../../business/settings.ts";
import { AthleteName } from "./AthleteName.tsx";
import { beat } from "./beat.ts";
import { formatNumber } from "./digits.ts";
import { PenaltyLadder } from "./PenaltyLadder.tsx";
import { SenshuBadge } from "./SenshuBadge.tsx";
import { SideMarker } from "./SideMarker.tsx";
import classes from "./SidePanel.module.css";
import { Term } from "./Term.tsx";

type SidePanelProps = {
  readonly side: SideName;
  readonly place: "left" | "right";
  readonly game: Game;
  readonly cues: Cues;
  readonly isAnimated: boolean;
  readonly digits: Settings["digits"];
};

/** One athlete's half: who it is, the score, Senshu and the penalties. */
export function SidePanel({
  side: name,
  place,
  game,
  cues,
  isAnimated,
  digits,
}: SidePanelProps) {
  const { t } = useTranslation();
  const key = name === "AKA" ? "aka" : "ao";
  const side = game[key];
  const sideStanding = standing(game, name);
  const out = whyOut(game, name);
  const isResultNew = cues.approvalId !== undefined;
  const isBeating =
    useReducedMotion() !== true && isResultNew && sideStanding === "won";
  const score = freshCue(cues, "score", name);
  const penalty = freshCue(cues, "penalty", name);
  const japanese = t(`terms.japanese.${key}`);
  return (
    <section
      className={classes[place]}
      aria-label={japanese}
      data-side={name}
      data-standing={sideStanding}
    >
      <header className={classes.header}>
        <div className={classes.label}>
          <SideMarker side={name} />
          <Term text={japanese} />
          <Term text={t(`terms.meaning.${key}`)} weight="plain" />
        </div>
        <m.div className={classes.identity} {...beat(isBeating)}>
          {side.athlete?.name !== undefined && (
            <AthleteName name={side.athlete.name} />
          )}
          {sideStanding === "won" && (
            <div className={classes.winner} data-new={isResultNew}>
              <Term text={t("terms.meaning.winner")} />
            </div>
          )}
          {out !== undefined && (
            <div className={classes.out}>
              <Term text={t(`terms.meaning.${out}`)} />
            </div>
          )}
        </m.div>
      </header>
      {/* Another key, another element: the animation starts again for each score. */}
      <div
        key={score?.entryId}
        className={classes.score}
        data-new={score !== undefined}
      >
        {formatNumber(side.total, digits)}
      </div>
      <div className={classes.senshu}>
        <SenshuBadge
          isHeld={side.hasSenshu}
          isNew={freshCue(cues, "senshu", name) !== undefined}
          isAnimated={isAnimated}
        />
      </div>
      <div
        key={penalty?.entryId}
        className={classes.penalties}
        data-new={penalty !== undefined}
      >
        <PenaltyLadder steps={penaltySteps(side, game.chuiLimit)} />
      </div>
    </section>
  );
}
