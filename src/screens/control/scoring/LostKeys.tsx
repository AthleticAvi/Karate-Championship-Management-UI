import { useTranslation } from "react-i18next";
import { AlertMark } from "../AlertMark.tsx";
import classes from "./LostKeys.module.css";
import { useHasFocus } from "./useHasFocus.tsx";

/**
 * Says that the keys go to another window, around the whole of what they would have worked. It is
 * drawn in the empty padding around it, so nothing moves and no button is covered.
 */
export function LostKeys() {
  const { t } = useTranslation();
  const hasFocus = useHasFocus();
  return hasFocus ? null : (
    <div className={classes.frame}>
      <p className={classes.band} role="alert">
        <AlertMark />
        {t("scoringDesk.noFocus")}
      </p>
    </div>
  );
}
