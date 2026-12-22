import type { ReactNode } from "react";
import type { Press } from "../../../business/boutAction.ts";
import { keysOf } from "../../../business/keyMap.ts";
import classes from "./PressButton.module.css";

type PressButtonProps = {
  /** What it does, and so the key drawn on it. */
  readonly press: Press;
  /** `side` sits on its athlete's color. `clear` is a quiet one that must be found at once. */
  readonly look: "primary" | "quiet" | "clear" | "side";
  /** The keys drawn on it, where they are not the press's own. */
  readonly keys?: readonly string[];
  readonly size?: "large" | "normal";
  /** For a button that is on or off, such as Senshu. */
  readonly isPressed?: boolean;
  /** It says why when pressed all the same, so it keeps the focus and the click. */
  readonly isOff?: boolean;
  readonly label?: string | undefined;
  readonly onPress: (press: Press) => void;
  /** The rest of a double click, for a button where leaving it out must be said. */
  readonly onExtraClick?: () => void;
  readonly children: ReactNode;
};

/** A button that does what a key does, with the key on it. */
export function PressButton({
  press,
  look,
  keys = keysOf(press),
  size = "normal",
  isPressed,
  isOff = false,
  label,
  onPress,
  onExtraClick,
  children,
}: PressButtonProps) {
  return (
    <button
      type="button"
      className={`${String(classes.button)} ${String(classes[look])} ${String(classes[size])}`}
      aria-label={label}
      aria-pressed={isPressed}
      aria-disabled={isOff}
      aria-keyshortcuts={
        keys.length === 0
          ? undefined
          : keys.join("+").replace("Ctrl", "Control")
      }
      onClick={({ detail }) => {
        // How many clicks in a row this one is, 0 from the keyboard: a double click counts once.
        if (detail <= 1) {
          onPress(press);
        } else {
          onExtraClick?.();
        }
      }}
    >
      <span className={classes.content}>{children}</span>
      {keys.length > 0 && (
        <span className={classes.keys} aria-hidden="true" dir="ltr">
          {keys.map((key) => (
            <kbd key={key} className={classes.key}>
              {key}
            </kbd>
          ))}
        </span>
      )}
    </button>
  );
}
