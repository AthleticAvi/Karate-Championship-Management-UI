import { useTranslation } from "react-i18next";
import type { SideName } from "../../business/game.ts";
import type { Settings } from "../../business/settings.ts";
import classes from "./IdleBoard.module.css";
import { sidesFromLeft } from "./sides.ts";
import { SideMarker } from "./SideMarker.tsx";
import { Term } from "./Term.tsx";

type IdleBoardProps = {
  readonly settings: Settings;
};

/** Before a game is chosen: whose half is whose, and nothing that reads as a score. */
export function IdleBoard({ settings }: IdleBoardProps) {
  return (
    <div className={classes.board}>
      {sidesFromLeft(settings.leftSide).map((side) => (
        <IdleSide key={side} side={side} />
      ))}
    </div>
  );
}

type IdleSideProps = {
  readonly side: SideName;
};

function IdleSide({ side }: IdleSideProps) {
  const { t } = useTranslation();
  const key = side === "AKA" ? "aka" : "ao";
  const japanese = t(`terms.japanese.${key}`);
  return (
    <section className={classes.side} aria-label={japanese} data-side={side}>
      <div className={classes.mark}>
        <SideMarker side={side} />
      </div>
      <div className={classes.name}>
        <Term text={japanese} />
        <Term text={t(`terms.meaning.${key}`)} weight="plain" />
      </div>
    </section>
  );
}
