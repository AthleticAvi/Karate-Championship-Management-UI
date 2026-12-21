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
  /** `ltr` for a value always in Latin letters, whatever the language. */
  readonly dir?: "ltr" | undefined;
};

/** A labelled input. */
export function TextField({ label, problem, ...input }: TextFieldProps) {
  const id = useId();
  const problemId = `${id}-problem`;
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
        aria-describedby={hasProblem ? problemId : undefined}
      />
      {hasProblem && (
        <p id={problemId} className={classes.problem}>
          <AlertMark />
          {problem}
        </p>
      )}
    </div>
  );
}
