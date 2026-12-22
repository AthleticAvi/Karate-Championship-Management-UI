import { useId, type ComponentProps } from "react";
import classes from "./SelectField.module.css";

type SelectFieldProps<Value extends string> = Omit<
  ComponentProps<"select">,
  "children" | "className" | "id" | "onChange" | "style" | "value"
> & {
  readonly label: string;
  /** Where the label would repeat, as on every row of a list, it is only read out. */
  readonly isLabelHidden?: boolean;
  readonly options: readonly {
    readonly value: Value;
    readonly label: string;
  }[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
};

/** A labelled choice of one from a few. */
export function SelectField<Value extends string>({
  label,
  isLabelHidden = false,
  options,
  value,
  onChange,
  ...select
}: SelectFieldProps<Value>) {
  const id = useId();
  return (
    <div className={classes.field}>
      {!isLabelHidden && (
        <label className={classes.label} htmlFor={id}>
          {label}
        </label>
      )}
      <div className={classes.control}>
        <select
          {...select}
          id={id}
          className={classes.select}
          aria-label={isLabelHidden ? label : undefined}
          value={value}
          onChange={({ target }) => {
            const chosen = options[target.selectedIndex];
            if (chosen !== undefined) {
              onChange(chosen.value);
            }
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
