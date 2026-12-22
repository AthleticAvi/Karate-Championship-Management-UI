import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../Button.tsx";
import { TextField } from "../TextField.tsx";
import { Dialog } from "./Dialog.tsx";
import classes from "./Dialog.module.css";

// The longest reason the backend takes.
const longestReason = 500;

type VoidDialogProps = {
  readonly onVoid: (reason: string) => void;
  readonly onClose: () => void;
};

/** Asks why a bout is closed without a result, which the backend keeps with it. */
export function VoidDialog({ onVoid, onClose }: VoidDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [isMissing, setMissing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  return (
    <Dialog
      title={t("scoringDesk.void.title")}
      firstField={field}
      onClose={onClose}
    >
      <form
        className={classes.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (reason.trim() === "") {
            setMissing(true);
          } else {
            onVoid(reason.trim());
            onClose();
          }
        }}
      >
        <TextField
          ref={field}
          label={t("scoringDesk.void.reason")}
          autoComplete="off"
          maxLength={longestReason}
          value={reason}
          problem={isMissing ? t("scoringDesk.void.reasonMissing") : undefined}
          onChange={({ target }) => {
            setReason(target.value);
            setMissing(false);
          }}
        />
        <p className={classes.note}>{t("scoringDesk.void.note")}</p>
        <div className={classes.actions}>
          <Button onClick={onClose}>{t("scoringDesk.void.close")}</Button>
          <Button type="submit" look="primary">
            {t("scoringDesk.void.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
