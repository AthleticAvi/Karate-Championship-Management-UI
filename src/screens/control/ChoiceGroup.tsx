import { useId, type ReactNode } from "react";
import classes from "./ChoiceGroup.module.css";

type ChoiceGroupProps<Option extends string> = {
  readonly legend: string;
  readonly options: readonly Option[];
  readonly value: Option;
  readonly onChange: (value: Option) => void;
  readonly renderOption: (option: Option) => ReactNode;
};

/** One of a few, all in view: native radio buttons, so the keyboard works as the platform's. */
export function ChoiceGroup<Option extends string>({
  legend,
  options,
  value,
  onChange,
  renderOption,
}: ChoiceGroupProps<Option>) {
  const name = useId();
  return (
    <fieldset className={classes.group}>
      <legend className={classes.legend}>{legend}</legend>
      {options.map((option) => (
        <label key={option} className={classes.option}>
          <input
            type="radio"
            className={classes.radio}
            name={name}
            value={option}
            checked={option === value}
            onChange={() => {
              onChange(option);
            }}
          />
          {renderOption(option)}
        </label>
      ))}
    </fieldset>
  );
}
