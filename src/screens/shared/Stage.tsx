import type { ReactNode } from "react";
import { displayTheme } from "../../business/settings.ts";
import classes from "./Stage.module.css";

type StageProps = {
  readonly children: ReactNode;
};

/**
 * The display's fixed stage, scaled as one to fit the box it is put in, whatever its size: the
 * display window, or a thumbnail. Left to right in every language, as the sides follow the mat;
 * each text sets its own direction. It has the display's theme wherever it is, so a thumbnail
 * looks as the display does.
 */
export function Stage({ children }: StageProps) {
  return (
    <div className={classes.frame} data-theme={displayTheme}>
      <div className={classes.stage} dir="ltr">
        {children}
      </div>
    </div>
  );
}
