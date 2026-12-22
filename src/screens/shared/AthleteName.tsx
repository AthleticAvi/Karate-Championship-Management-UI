import { useLayoutEffect, useRef } from "react";
import classes from "./AthleteName.module.css";

type AthleteNameProps = {
  readonly name: string;
};

/** One line, shrunk to fit its box; at the smallest size allowed it ends in an ellipsis. */
export function AthleteName({ name }: AthleteNameProps) {
  const line = useRef<HTMLParagraphElement>(null);

  // How wide a name is, only the browser knows, and only once its font has loaded.
  useLayoutEffect(() => {
    const element = line.current;
    if (element === null) {
      return;
    }
    const fit = () => {
      element.style.removeProperty("--fit");
      // A pixel to spare: both widths are rounded, and a fraction too many ends in an ellipsis.
      element.style.setProperty(
        "--fit",
        String(Math.min(1, (element.clientWidth - 1) / element.scrollWidth)),
      );
    };
    fit();
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [name]);

  return (
    <p ref={line} className={classes.name} dir="auto">
      {name}
    </p>
  );
}
