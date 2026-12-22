import { useLayoutEffect, useRef } from "react";
import classes from "./AthleteName.module.css";

type AthleteNameProps = {
  readonly name: string;
};

/**
 * One line, shrunk to fit its box. A name too long for that at the smallest size allowed takes two
 * lines at that size, and past two it ends in an ellipsis.
 */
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
      element.removeAttribute("data-lines");
      // A pixel to spare: both widths are rounded, and a fraction too many ends in an ellipsis.
      const ratio = Math.min(
        1,
        (element.clientWidth - 1) / element.scrollWidth,
      );
      element.style.setProperty("--fit", String(ratio));
      const style = getComputedStyle(element);
      const size = (name: string) => parseFloat(style.getPropertyValue(name));
      if (
        ratio >=
        size("--size-display-label") / size("--size-display-names")
      ) {
        return;
      }
      element.setAttribute("data-lines", "two");
      // Letters reach a little past two lines; a third line adds a whole one.
      if (element.scrollHeight > element.clientHeight * 1.25) {
        element.setAttribute("data-lines", "more");
      }
    };
    fit();
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [name]);

  return (
    <p ref={line} className={classes.name} dir="auto">
      {/* A hyphen that does not break, so a line ends between words only. */}
      {name.replace(/[-\u2010]/g, "\u2011")}
    </p>
  );
}
