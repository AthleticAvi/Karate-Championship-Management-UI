import type { SideName } from "../../business/game.ts";
import classes from "./SideMarker.module.css";

type SideMarkerProps = {
  readonly side: SideName;
};

/** The side's own shape, so color never tells the sides apart alone. Sized by the text around it. */
export function SideMarker({ side }: SideMarkerProps) {
  return (
    <span
      className={side === "AKA" ? classes.circle : classes.square}
      aria-hidden="true"
    />
  );
}
