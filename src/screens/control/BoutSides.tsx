import { useTranslation } from "react-i18next";
import type { Bout } from "../../business/bout.ts";
import type { Athlete } from "../../business/game.ts";
import { SideMarker } from "../shared/SideMarker.tsx";
import classes from "./BoutSides.module.css";

/**
 * Who fights whom, each on their side's color with its marker and name. AKA is on the right and AO
 * on the left in either language, as on the mat.
 */
export function BoutSides({ aka, ao }: Pick<Bout, "aka" | "ao">) {
  const { t, i18n } = useTranslation();
  const dir = i18n.dir();
  const nameOf = (athlete: Athlete | undefined) =>
    athlete?.name ?? t("bouts.unknownName");
  return (
    <span className={classes.sides} dir="rtl">
      <span className={classes.aka} dir={dir}>
        <SideMarker side="AKA" />
        <span className={classes.term}>{t("terms.japanese.aka")}</span>
        <bdi className={classes.name}>{nameOf(aka)}</bdi>
      </span>
      <span className={classes.ao} dir={dir}>
        <SideMarker side="AO" />
        <span className={classes.term}>{t("terms.japanese.ao")}</span>
        <bdi className={classes.name}>{nameOf(ao)}</bdi>
      </span>
    </span>
  );
}
