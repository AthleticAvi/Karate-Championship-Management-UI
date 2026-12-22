import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../Button.tsx";
import { TextField } from "../TextField.tsx";
import { Dialog } from "./Dialog.tsx";
import classes from "./Dialog.module.css";

// The longest reason the backend takes.
const longestReason = 500;

type ReasonDialogProps = {
  readonly kind: "void" | "reopen";
  readonly onSubmit: (answer: {
    readonly kind: ReasonDialogProps["kind"];
    readonly reason: string;
  }) => void;
  readonly onClose: () => void;
};

/** Asks why a bout is voided or reopened, which the backend keeps with it. */
export function ReasonDialog({ kind, onSubmit, onClose }: ReasonDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [isMissing, setMissing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  return (
    <Dialog
      title={t(`scoringDesk.${kind}.title`)}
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
            onSubmit({ kind, reason: reason.trim() });
            onClose();
          }
        }}
      >
        <TextField
          ref={field}
          label={t(`scoringDesk.${kind}.reason`)}
          autoComplete="off"
          maxLength={longestReason}
          value={reason}
          problem={
            isMissing ? t(`scoringDesk.${kind}.reasonMissing`) : undefined
          }
          onChange={({ target }) => {
            setReason(target.value);
            setMissing(false);
          }}
        />
        <p className={classes.note}>{t(`scoringDesk.${kind}.note`)}</p>
        <div className={classes.actions}>
          <Button onClick={onClose}>{t(`scoringDesk.${kind}.close`)}</Button>
          <Button type="submit" look="primary">
            {t(`scoringDesk.${kind}.submit`)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
