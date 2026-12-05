// The Motion features LazyMotion loads after the first render, in a chunk of their own: see
// main.tsx. domAnimation covers animations, variants, exit animations and tap, hover and focus
// gestures; domMax adds drag and layout animations.
export { domAnimation } from "motion/react";
