import { useId, type ComponentProps } from "react";
import { AlertMark } from "./AlertMark.tsx";
import classes from "./TextField.module.css";

type TextFieldProps = Omit<
  ComponentProps<"input">,
  "aria-describedby" | "aria-invalid" | "className" | "dir" | "id" | "style"
> & {
  readonly label: string;
  /** What is wrong with the value; the field is marked invalid while there is one. */
  readonly problem?: string | undefined;
  /** What helps while typing, with nothing wrong. Hidden while there is a problem. */
  readonly hint?: string | undefined;
  /** `ltr` for a value always in Latin letters, whatever the language. */
  readonly dir?: "ltr" | undefined;
};

/** A labelled input. */
export function TextField({ label, problem, hint, ...input }: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const hasProblem = problem !== undefined;
  return (
    <div className={classes.field}>
      <label className={classes.label} htmlFor={id}>
        {label}
      </label>
      <input
        {...input}
        id={id}
        className={classes.input}
        aria-invalid={hasProblem}
        aria-describedby={hasProblem || hint !== undefined ? noteId : undefined}
      />
      {hasProblem && (
        <p id={noteId} className={classes.problem}>
          <AlertMark />
          {problem}
        </p>
      )}
      {!hasProblem && hint !== undefined && (
        <p id={noteId} className={classes.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
