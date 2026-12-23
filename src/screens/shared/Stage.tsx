import type { ReactNode } from "react";
import type { Theme } from "../../business/settings.ts";
import classes from "./Stage.module.css";

type StageProps = {
  readonly theme: Theme;
  readonly children: ReactNode;
};

/**
 * The display's fixed stage, scaled as one to fit the box it is put in, whatever its size: the
 * display window, or a thumbnail. Left to right in every language, as the sides follow the mat;
 * each text sets its own direction. It takes its theme here and not from the page, so a thumbnail
 * looks as the display does.
 */
export function Stage({ theme, children }: StageProps) {
  return (
    <div className={classes.frame} data-theme={theme}>
      <div className={classes.stage} dir="ltr">
        {children}
      </div>
    </div>
  );
}
