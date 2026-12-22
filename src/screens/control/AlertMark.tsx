import classes from "./AlertMark.module.css";

/** Marks a problem beside its text, as tall as that text, so it never rests on color alone. */
export function AlertMark() {
  return (
    <svg className={classes.mark} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6.5v7M12 17.25v.25" />
    </svg>
  );
}
