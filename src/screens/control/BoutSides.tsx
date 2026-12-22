import { useTranslation } from "react-i18next";
import type { Bout } from "../../business/bout.ts";
import { defaultSettings } from "../../business/settings.ts";
import { SideMarker } from "../shared/SideMarker.tsx";
import { sidesFromLeft } from "../shared/sides.ts";
import classes from "./BoutSides.module.css";

/**
 * Who fights whom, each on their side's color with its marker and name. The sides follow the mat,
 * not the language, as on the display.
 */
export function BoutSides({ aka, ao }: Pick<Bout, "aka" | "ao">) {
  const { t, i18n } = useTranslation();
  return (
    <span className={classes.sides} dir="ltr">
      {sidesFromLeft(defaultSettings.leftSide).map((side) => {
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
          </span>
        );
      })}
    </span>
  );
}
