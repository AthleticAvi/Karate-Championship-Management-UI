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
    initial: false as const,
    animate: {
      transform: isBeating
        ? ["scale(1)", "scale(1.05)", "scale(1)"]
        : "scale(1)",
    },
    transition: {
      duration: up.duration,
      delay: durationMs("--duration-slow") / 1000,
      ease: [up.ease, down.ease],
      repeat: 2,
    },
  };
}
