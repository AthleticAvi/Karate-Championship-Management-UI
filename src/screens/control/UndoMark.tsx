import classes from "./UndoMark.module.css";

/** The arrow that says undo at a glance, beside the word for it. */
export function UndoMark() {
  return (
    <svg className={classes.mark} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3" />
    </svg>
  );
}
