import { useEffect, useEffectEvent } from "react";
import type { Press } from "../../../business/boutAction.ts";
import type { SideName } from "../../../business/game.ts";
import { pressOf } from "../../../business/keyMap.ts";

/**
 * The keyboard map, wherever the focus is. A key of the map does its own work only: Space on a
 * focused button works the clock and does not click the button too. A held key counts once.
 */
export function useScoringKeys(
  press: (asked: Press) => void,
  isActive: boolean,
  leftSide: SideName,
): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isActive) {
      return;
    }
    const asked = pressOf(event, leftSide);
    // The browser clicks a focused button again for every repeat of a held Enter.
    if (asked !== undefined || (event.repeat && event.key === "Enter")) {
      event.preventDefault();
    }
    if (asked !== undefined && !event.repeat) {
      press(asked);
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      onKeyDown(event);
    };
    window.addEventListener("keydown", listener);
    return () => {
      window.removeEventListener("keydown", listener);
    };
  }, []);
}
