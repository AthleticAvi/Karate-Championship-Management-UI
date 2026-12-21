import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Account, Role } from "../../business/account.ts";
import type { ControlView } from "../../business/session.ts";
import { Button } from "./Button.tsx";
import classes from "./ControlFrame.module.css";

type ControlFrameProps = {
  readonly account: Account;
  readonly views: readonly ControlView[];
  readonly currentView: ControlView;
  readonly onViewChange: (view: ControlView) => void;
  readonly onSignOut: () => void;
  /** The current view, given all the space under the bar. */
  readonly children: ReactNode;
};

function roleTerm(role: Role) {
  switch (role) {
    case "SCOREKEEPER":
      return "terms.meaning.scorekeeper";
    case "ADMIN":
      return "terms.meaning.admin";
  }
}

/** The control window once signed in: a bar with the views and the account, then the view. */
export function ControlFrame({
  account,
  views,
  currentView,
  onViewChange,
  onSignOut,
  children,
}: ControlFrameProps) {
  const { t } = useTranslation();
  return (
    <div className={classes.frame}>
      <header className={classes.bar}>
        <nav className={classes.views} aria-label={t("control.views.label")}>
          {views.map((view) => (
            <button
              key={view}
              type="button"
              className={classes.view}
              aria-current={view === currentView ? "page" : undefined}
              onClick={() => {
                onViewChange(view);
              }}
            >
              {t(`control.views.${view}`)}
            </button>
          ))}
        </nav>
        <p className={classes.account}>
          <bdi className={classes.username} title={account.username}>
            {account.username}
          </bdi>
          <span className={classes.role}>{t(roleTerm(account.role))}</span>
        </p>
        <Button onClick={onSignOut}>{t("control.signOut")}</Button>
      </header>
      <main className={classes.main}>{children}</main>
    </div>
  );
}
