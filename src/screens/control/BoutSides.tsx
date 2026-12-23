import { useTranslation } from "react-i18next";
import type { Bout } from "../../business/bout.ts";
import type { SideName } from "../../business/game.ts";
import { SideMarker } from "../shared/SideMarker.tsx";
import { sidesFromLeft } from "../shared/sides.ts";
import classes from "./BoutSides.module.css";

type BoutSidesProps = Pick<Bout, "aka" | "ao"> & {
  readonly leftSide: SideName;
  /** The side to tag as the winner. */
  readonly winner?: SideName | undefined;
};

/**
 * Who fights whom, each on their side's color with its marker and name. The sides follow the mat,
 * not the language, as on the display.
 */
export function BoutSides({ aka, ao, leftSide, winner }: BoutSidesProps) {
  const { t, i18n } = useTranslation();
  return (
    <span className={classes.sides} dir="ltr">
      {sidesFromLeft(leftSide).map((side) => {
        const isAka = side === "AKA";
        const athlete = isAka ? aka : ao;
        return (
          <span
            key={side}
            className={isAka ? classes.aka : classes.ao}
            dir={i18n.dir()}
          >
            <SideMarker side={side} />
            <span className={classes.term}>
              {t(isAka ? "terms.japanese.aka" : "terms.japanese.ao")}
            </span>
            <bdi className={classes.name}>
              {athlete?.name ?? t("bouts.unknownName")}
            </bdi>
            {side === winner && (
              <span className={classes.winner}>
                {t("terms.meaning.winner")}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
