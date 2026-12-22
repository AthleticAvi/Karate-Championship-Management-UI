import {
  startTransition,
  useActionState,
  useRef,
  type SubmitEvent,
} from "react";
import { useTranslation } from "react-i18next";
import type { Credentials } from "../../business/account.ts";
import type { SignInOutcome } from "../../business/session.ts";
import { languages, type Settings } from "../../business/settings.ts";
import { Button } from "./Button.tsx";
import { ProblemNotice } from "./ProblemNotice.tsx";
import classes from "./SignIn.module.css";
import { TextField } from "./TextField.tsx";

type SignInProps = {
  readonly signIn: (credentials: Credentials) => Promise<SignInOutcome>;
  /** The user was signed in until the backend refused their credentials. */
  readonly wasRefused: boolean;
  readonly language: Settings["language"];
  readonly onLanguageChange: (language: Settings["language"]) => void;
};

type Attempt = {
  readonly isUsernameMissing: boolean;
  readonly isPasswordMissing: boolean;
  readonly problem?: "sessionRefused" | "refused" | "unavailable";
};

const complete = { isUsernameMissing: false, isPasswordMissing: false };

export function SignIn({
  signIn,
  wasRefused,
  language,
  onLanguageChange,
}: SignInProps) {
  const { t } = useTranslation();
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [attempt, submit, isPending] = useActionState<Attempt, Credentials>(
    async (previous, credentials) => {
      const isUsernameMissing = credentials.username === "";
      const isPasswordMissing = credentials.password === "";
      if (isUsernameMissing || isPasswordMissing) {
        (isUsernameMissing ? usernameRef : passwordRef).current?.focus();
        return { isUsernameMissing, isPasswordMissing };
      }
      const outcome = await signIn(credentials);
      if (outcome === "signedIn") {
        return complete;
      }
      if (outcome === "refused") {
        // Selected, so typing replaces it.
        passwordRef.current?.select();
      }
      return { ...complete, problem: outcome };
    },
    wasRefused ? { ...complete, problem: "sessionRefused" } : complete,
  );

  // Not the form's `action`, which empties the fields after every attempt: only the password was
  // wrong, or nothing was. https://react.dev/reference/react-dom/components/form
  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (isPending) {
      return;
    }
    startTransition(() => {
      submit({
        username: usernameRef.current?.value ?? "",
        password: passwordRef.current?.value ?? "",
      });
    });
  }

  return (
    <main className={classes.page}>
      {/* noValidate: the browser's own messages follow its language, not the app's. */}
      <form className={classes.form} noValidate onSubmit={handleSubmit}>
        <h1 className={classes.title}>{t("signIn.title")}</h1>
        <TextField
          ref={usernameRef}
          label={t("signIn.username")}
          problem={
            attempt.isUsernameMissing ? t("signIn.usernameMissing") : undefined
          }
          dir="ltr"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the page holds this form only.
          autoFocus
        />
        <TextField
          ref={passwordRef}
          type="password"
          label={t("signIn.password")}
          problem={
            attempt.isPasswordMissing ? t("signIn.passwordMissing") : undefined
          }
          dir="ltr"
          autoComplete="current-password"
          required
        />
        {/* Not `disabled`, which drops the focus: Enter then would not try again. */}
        <Button look="primary" type="submit" aria-disabled={isPending}>
          {t(isPending ? "signIn.pending" : "signIn.submit")}
        </Button>
        {/* Under the button, so it moves nothing. Gone while pending, so it is read out again. */}
        {attempt.problem !== undefined && !isPending && (
          <ProblemNotice>{t(`signIn.${attempt.problem}`)}</ProblemNotice>
        )}
      </form>
      {/* After the form, so the username stays first. Each language is named in itself. */}
      <div className={classes.languages}>
        {languages
          .filter((other) => other !== language)
          .map((other) => (
            <Button
              key={other}
              lang={other}
              onClick={() => {
                onLanguageChange(other);
              }}
            >
              {t(`languageNames.${other}`)}
            </Button>
          ))}
      </div>
    </main>
  );
}
