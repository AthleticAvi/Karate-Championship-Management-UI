import { durationMs, transition } from "./motionTokens.ts";

/**
 * What an `m` element takes to beat three times, slowly, then rest for good: the result, calling
 * for the eye once the word winner is in place. Not beating, it rests from the start.
 */
export function beat(isBeating: boolean) {
  const period = "--pulse-period-winner";
  const up = transition(period, "--ease-enter");
  const down = transition(period, "--ease-exit");
  return {
    // Not false, which would also hold back the beat of an element that comes with the result.
    initial: isBeating && { transform: "scale(1)" },
    animate: {
      transform: isBeating
        ? ["scale(1)", "scale(1.05)", "scale(1)"]
        : "scale(1)",
    },
    // A result taken back stops at once.
    transition: isBeating
      ? {
          duration: up.duration,
          delay: durationMs("--duration-slow") / 1000,
          ease: [up.ease, down.ease],
          repeat: 2,
        }
      : { duration: 0 },
  };
}
