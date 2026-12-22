import classes from "./Term.module.css";

/**
 * A text of the display. Its direction and its font follow its own letters, not the language: a
 * Japanese term, and an athlete's name, can be in either script.
 */
export function Term({
  text,
  weight = "strong",
}: {
  readonly text: string;
  readonly weight?: "strong" | "plain";
}) {
  return (
    <span className={classes[weight]} dir="auto">
      {text}
    </span>
  );
}
