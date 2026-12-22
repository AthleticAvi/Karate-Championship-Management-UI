import type { ComponentProps } from "react";
import classes from "./Button.module.css";

type ButtonProps = Omit<ComponentProps<"button">, "className" | "style"> & {
  /** `primary` for the view's one main action, `quiet` for any other. */
  readonly look?: "primary" | "quiet";
};

/** A button that submits nothing unless its `type` says so. */
export function Button({
  look = "quiet",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={`${String(classes.button)} ${String(classes[look])}`}
    />
  );
}
