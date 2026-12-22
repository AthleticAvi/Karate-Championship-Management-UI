import type { Easing } from "motion/react";

// Motion takes numbers and its own easing names, so the theme's values are read from the page:
// the stylesheets stay their one owner.

type Duration =
  | "--duration-fast"
  | "--duration-slow"
  | "--duration-banner"
  | "--duration-banner-min"
  | "--pulse-period-winner";

export function durationMs(token: Duration): number {
  const value = read(token);
  // A build may write 500ms as .5s.
  return value.endsWith("ms") ? parseFloat(value) : parseFloat(value) * 1000;
}

const easings: Readonly<Record<string, Easing>> = {
  "ease-in": "easeIn",
  "ease-out": "easeOut",
};

/** How something enters or leaves, as Motion takes it: seconds, and an easing. */
export function transition(
  duration: Duration,
  ease: "--ease-enter" | "--ease-exit",
): { readonly duration: number; readonly ease: Easing } {
  const easing = easings[read(ease)];
  if (easing === undefined) {
    throw new Error(`Motion has no name here for the easing of ${ease}`);
  }
  return { duration: durationMs(duration) / 1000, ease: easing };
}

function read(token: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
}
