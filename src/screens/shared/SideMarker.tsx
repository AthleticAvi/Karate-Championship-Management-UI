import type { SideName } from "../../business/game.ts";
import classes from "./SideMarker.module.css";

/** The side's own shape, so color never tells the sides apart alone. Sized by the text around it. */
export function SideMarker({ side }: { readonly side: SideName }) {
  return (
    <span
      className={side === "AKA" ? classes.circle : classes.square}
      aria-hidden="true"
    />
  );
}
