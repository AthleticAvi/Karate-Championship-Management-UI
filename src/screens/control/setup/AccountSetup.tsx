import { useRef, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  passwordProblem,
  usernameProblem,
  type Role,
} from "../../../business/account.ts";
import { Button } from "../Button.tsx";
import { roleTerm } from "../ControlFrame.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { SelectField } from "../SelectField.tsx";
import { TextField } from "../TextField.tsx";
import classes from "./AccountSetup.module.css";
import columns from "./columns.module.css";
import type { AccountsSetup } from "./ports.ts";

type AccountSetupProps = {
  readonly accounts: AccountsSetup;
  /** Who is signed in. */
  readonly username: string;
};

/** The accounts, added and deleted by username: the backend gives no list of them. */
export function AccountSetup({ accounts, username }: AccountSetupProps) {
  return (
    <div className={classes.forms}>
      <CreateAccount create={accounts.create} />
      <DeleteAccount remove={accounts.remove} own={username} />
    </div>
  );
}

const roles = ["SCOREKEEPER", "ADMIN"] as const satisfies readonly Role[];

type Attempt<Problem extends string> =
  | { readonly kind: "idle" }
  // Sent with a field that was not right: each says so.
  | { readonly kind: "checked" }
  | { readonly kind: "pending" }
  | { readonly kind: "done"; readonly name: string }
  | { readonly kind: "failed"; readonly problem: Problem };

function CreateAccount({
  create,
}: {
  readonly create: AccountsSetup["create"];
}) {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("SCOREKEEPER");
  const [attempt, setAttempt] = useState<
    Attempt<"accounts.taken" | "refused" | "accounts.unavailable">
  >({ kind: "idle" });
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const wrongUsername = usernameProblem(username);
  const wrongPassword = passwordProblem(password);
  const isChecked = attempt.kind === "checked";

  async function submit() {
    if (wrongUsername !== undefined || wrongPassword !== undefined) {
      setAttempt({ kind: "checked" });
      (wrongUsername === undefined
        ? passwordRef
        : usernameRef
      ).current?.focus();
      return;
    }
    const submittedFrom = document.activeElement;
    setAttempt({ kind: "pending" });
    const outcome = await create({ username, password, role });
    switch (outcome) {
      case "created":
        setAttempt({ kind: "done", name: username });
        // What was typed for the next one meanwhile stays.
        setUsername((current) => (current === username ? "" : current));
        setPassword((current) => (current === password ? "" : current));
        if (document.activeElement === submittedFrom) {
          usernameRef.current?.focus();
        }
        return;
      case "taken":
        setAttempt({ kind: "failed", problem: "accounts.taken" });
        usernameRef.current?.select();
        return;
      case "refused":
        setAttempt({ kind: "failed", problem: outcome });
        return;
      case "unavailable":
        setAttempt({ kind: "failed", problem: "accounts.unavailable" });
        return;
    }
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (attempt.kind !== "pending") {
      void submit();
    }
  }

  return (
    <form className={columns.form} noValidate onSubmit={handleSubmit}>
      <h2 className={columns.title}>{t("setup.accounts.addTitle")}</h2>
      <TextField
        ref={usernameRef}
        label={t("signIn.username")}
        value={username}
        onChange={({ target }) => {
          setUsername(target.value);
        }}
        problem={
          isChecked && wrongUsername !== undefined
            ? t(
                wrongUsername === "missing"
                  ? "signIn.usernameMissing"
                  : "setup.accounts.usernameInvalid",
              )
            : undefined
        }
        hint={t("setup.accounts.usernameHint")}
        dir="ltr"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required
      />
      <TextField
        ref={passwordRef}
        type="password"
        label={t("signIn.password")}
        value={password}
        onChange={({ target }) => {
          setPassword(target.value);
        }}
        problem={
          isChecked && wrongPassword !== undefined
            ? t(
                wrongPassword === "missing"
                  ? "signIn.passwordMissing"
                  : "setup.accounts.passwordTooLong",
              )
            : undefined
        }
        dir="ltr"
        autoComplete="new-password"
        required
      />
      <SelectField
        label={t("setup.accounts.role")}
        options={roles.map((value) => ({ value, label: t(roleTerm(value)) }))}
        value={role}
        onChange={setRole}
      />
      <div className={columns.actions}>
        <Button
          look="primary"
          type="submit"
          aria-disabled={attempt.kind === "pending"}
        >
          {t(
            attempt.kind === "pending" ? "setup.saving" : "setup.accounts.add",
          )}
        </Button>
      </div>
      <div role="status" className={columns.status}>
        {attempt.kind === "done" && (
          <p>{t("setup.accounts.created", { name: attempt.name })}</p>
        )}
      </div>
      {attempt.kind === "failed" && (
        <ProblemNotice>{t(`setup.${attempt.problem}`)}</ProblemNotice>
      )}
    </form>
  );
}

type DeleteAccountProps = {
  readonly remove: AccountsSetup["remove"];
  /** The username signed in now. */
  readonly own: string;
};

function DeleteAccount({ remove, own }: DeleteAccountProps) {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const [attempt, setAttempt] = useState<
    Attempt<"notFound" | "lastAdmin" | "unavailable">
  >({ kind: "idle" });
  const usernameRef = useRef<HTMLInputElement>(null);

  async function submit() {
    if (username === "") {
      setAttempt({ kind: "checked" });
      usernameRef.current?.focus();
      return;
    }
    setAttempt({ kind: "pending" });
    const outcome = await remove(username);
    if (outcome === "deleted") {
      setAttempt({ kind: "done", name: username });
      setUsername((current) => (current === username ? "" : current));
    } else {
      setAttempt({ kind: "failed", problem: outcome });
    }
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (attempt.kind !== "pending") {
      void submit();
    }
  }

  return (
    <form className={columns.form} noValidate onSubmit={handleSubmit}>
      <h2 className={columns.title}>{t("setup.accounts.deleteTitle")}</h2>
      <p className={classes.note}>{t("setup.accounts.noList")}</p>
      <TextField
        ref={usernameRef}
        label={t("signIn.username")}
        value={username}
        onChange={({ target }) => {
          setUsername(target.value);
        }}
        problem={
          attempt.kind === "checked" && username === ""
            ? t("signIn.usernameMissing")
            : undefined
        }
        hint={username === own ? t("setup.accounts.own") : undefined}
        dir="ltr"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required
      />
      <div className={columns.actions}>
        <Button type="submit" aria-disabled={attempt.kind === "pending"}>
          {t("setup.accounts.delete")}
        </Button>
      </div>
      <div role="status" className={columns.status}>
        {attempt.kind === "done" && (
          <p>{t("setup.accounts.deleted", { name: attempt.name })}</p>
        )}
      </div>
      {attempt.kind === "failed" && (
        <ProblemNotice>{t(`setup.accounts.${attempt.problem}`)}</ProblemNotice>
      )}
    </form>
  );
}
