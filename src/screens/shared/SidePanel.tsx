import { useTranslation } from "react-i18next";
import type { Game, SideName } from "../../business/game.ts";
import { penaltySteps, standing } from "../../business/scoreboard.ts";
import type { Settings } from "../../business/settings.ts";
import { AthleteName } from "./AthleteName.tsx";
import { formatNumber } from "./digits.ts";
import { PenaltyLadder } from "./PenaltyLadder.tsx";
import { SideMarker } from "./SideMarker.tsx";
import classes from "./SidePanel.module.css";
import { Term } from "./Term.tsx";

type SidePanelProps = {
  readonly side: SideName;
  readonly place: "left" | "right";
  readonly game: Game;
  readonly digits: Settings["digits"];
};

/** One athlete's half: who it is, the score, Senshu and the penalties. */
export function SidePanel({ side: name, place, game, digits }: SidePanelProps) {
  const { t } = useTranslation();
  const key = name === "AKA" ? "aka" : "ao";
  const side = game[key];
  const sideStanding = standing(game, name);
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
        {side.athlete?.name !== undefined && (
          <AthleteName name={side.athlete.name} />
        )}
        {sideStanding === "won" && (
          <div className={classes.winner}>
            <Term text={t("terms.meaning.winner")} />
          </div>
        )}
      </header>
      <div className={classes.score}>{formatNumber(side.total, digits)}</div>
      {side.hasSenshu && (
        <div className={classes.senshu}>{t("terms.japanese.senshu")}</div>
      )}
      <div className={classes.penalties}>
        <PenaltyLadder steps={penaltySteps(side, game.chuiLimit)} />
      </div>
    </section>
  );
}
