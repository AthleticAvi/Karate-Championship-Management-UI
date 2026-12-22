import type { ReactNode } from "react";
import classes from "./Stage.module.css";

/**
 * The display's fixed stage, scaled as one to fit the box it is put in, whatever its size: the
 * display window, or a thumbnail. Left to right in every language, as the sides follow the mat;
 * each text sets its own direction.
 */
export function Stage({ children }: { readonly children: ReactNode }) {
  return (
    <div className={classes.frame}>
      <div className={classes.stage} dir="ltr">
        {children}
      </div>
    </div>
  );
}
