import { afterEach, expect, test, vi } from "vitest";
import { beat } from "./beat.ts";
import { durationMs, transition } from "./motionTokens.ts";

// Node has no stylesheet: this stands in for the page's.
function theme(tokens: Readonly<Record<string, string>>) {
  vi.stubGlobal("document", { documentElement: {} });
  vi.stubGlobal("getComputedStyle", () => ({
    getPropertyValue: (name: string) => tokens[name] ?? "",
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// The build shortens 500ms to .5s.
test.each([
  ["500ms", 500],
  [" .5s", 500],
  ["2.5s", 2500],
])("durationMs_%s_isReadInMilliseconds", (value, expected) => {
  theme({ "--duration-slow": value });

  expect(durationMs("--duration-slow")).toBe(expected);
});

test("transition_tokens_becomeMotionsSecondsAndEasing", () => {
  theme({ "--duration-fast": "100ms", "--ease-exit": "ease-in" });

  expect(transition("--duration-fast", "--ease-exit")).toEqual({
    duration: 0.1,
    ease: "easeIn",
  });
});

test("transition_easingMotionHasNoNameFor_isRefused", () => {
  theme({ "--duration-fast": "100ms", "--ease-exit": "steps(2)" });

  expect(() => transition("--duration-fast", "--ease-exit")).toThrow(
    "--ease-exit",
  );
});

test("beat_on_takesTheWinnersPeriodThreeTimes", () => {
  theme({
    "--pulse-period-winner": "1s",
    "--duration-slow": "500ms",
    "--ease-enter": "ease-out",
    "--ease-exit": "ease-in",
  });

  const { animate, transition: timing } = beat(true);

  expect(animate.transform).toHaveLength(3);
  expect(timing).toEqual({
    duration: 1,
    delay: 0.5,
    ease: ["easeOut", "easeIn"],
    repeat: 2,
  });
  expect(beat(false)).toEqual({
    initial: false,
    animate: { transform: "scale(1)" },
    transition: { duration: 0 },
  });
});
