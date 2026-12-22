import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { readTime, toMinutesAndSeconds } from "../../../business/mainClock.ts";
import { Button } from "../Button.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { TextField } from "../TextField.tsx";
import { Dialog } from "./Dialog.tsx";
import classes from "./Dialog.module.css";

type SetTimeDialogProps = {
  readonly remainingMs: number;
  readonly onSet: (remainingMs: number) => void;
  readonly onClose: () => void;
};

/** Puts the clock at the time the officials give, such as after the system stopped mid-bout. */
export function SetTimeDialog({
  remainingMs,
  onSet,
  onClose,
}: SetTimeDialogProps) {
  const { t } = useTranslation();
  const [first] = useState(() => toMinutesAndSeconds(remainingMs));
  const minutes = useRef<HTMLInputElement>(null);
  const seconds = useRef<HTMLInputElement>(null);
  const [isInvalid, setInvalid] = useState(false);
  const submit = () => {
    const typed = readTime(
      minutes.current?.value ?? "",
      seconds.current?.value ?? "",
    );
    // Left as it was, it is the time to the millisecond, not the seconds shown.
    const time =
      typed === (first.minutes * 60 + first.seconds) * 1000
        ? remainingMs
        : typed;
    if (time === undefined) {
      setInvalid(true);
    } else {
      onSet(time);
      onClose();
    }
  };
  return (
    <Dialog
      title={t("scoringDesk.setTime.title")}
      firstField={minutes}
      onClose={onClose}
    >
      <form
        className={classes.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {/* Minutes on the left, as on the clock. */}
        <div className={classes.time} dir="ltr">
          <TextField
            ref={minutes}
            label={t("scoringDesk.setTime.minutes")}
            onFocus={selectAll}
            onKeyDown={ignoreSpace}
            inputMode="numeric"
            autoComplete="off"
            defaultValue={first.minutes}
          />
          <TextField
            ref={seconds}
            label={t("scoringDesk.setTime.seconds")}
            onFocus={selectAll}
            onKeyDown={ignoreSpace}
            inputMode="numeric"
            autoComplete="off"
            defaultValue={first.seconds}
          />
        </div>
        {isInvalid && (
          <ProblemNotice>{t("scoringDesk.setTime.invalid")}</ProblemNotice>
        )}
        <div className={classes.actions}>
          <Button onClick={onClose}>{t("scoringDesk.setTime.close")}</Button>
          <Button type="submit" look="primary">
            {t("scoringDesk.setTime.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Pressed out of habit to start the clock, it would replace the number that is selected. */
function ignoreSpace(event: KeyboardEvent): void {
  if (event.code === "Space") {
    event.preventDefault();
  }
}

/** What is typed replaces what is there. */
function selectAll({ currentTarget }: FocusEvent<HTMLInputElement>): void {
  currentTarget.select();
}
