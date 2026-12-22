import {
  Activity,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { isInProgress } from "../../../business/bout.ts";
import type { SideName } from "../../../business/game.ts";
import { BoutSides } from "../BoutSides.tsx";
import { Button } from "../Button.tsx";
import { Listed } from "../Listed.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { ViewNav } from "../ViewNav.tsx";
import { AccountSetup } from "./AccountSetup.tsx";
import { BoutSetup } from "./BoutSetup.tsx";
import { PeopleSetup } from "./PeopleSetup.tsx";
import type { ControlSetup } from "./ports.ts";
import classes from "./Setup.module.css";

const sections = ["athletes", "referees", "bouts", "accounts"] as const;

type SetupProps = {
  readonly setup: ControlSetup;
  /** Who is signed in. */
  readonly username: string;
  /** The side on the left of the display. */
  readonly leftSide: SideName;
  /** Goes on to scoring a bout. */
  readonly onScore: (boutId: string) => void;
};

/** What an admin prepares, locked while a bout is in progress. */
export function Setup({ setup, username, leftSide, onScore }: SetupProps) {
  const { t } = useTranslation();
  const [section, setSection] = useState<(typeof sections)[number]>("athletes");
  const { list } = setup.bouts;
  const { reload } = list;
  const bouts = useSyncExternalStore(list.subscribe, list.getSnapshot);
  // Read again for each section: a bout may have started since, and that locks them all.
  useEffect(() => {
    void reload();
  }, [reload, section]);

  const running =
    bouts.kind === "loaded"
      ? bouts.items.find(({ status }) => isInProgress(status))
      : undefined;
  const checkAgain = () => {
    void reload();
  };
  const content: Record<(typeof sections)[number], ReactNode> = {
    athletes: <PeopleSetup kind="athletes" people={setup.athletes} />,
    referees: <PeopleSetup kind="referees" people={setup.referees} />,
    bouts: (
      <BoutSetup
        bouts={setup.bouts}
        athletes={setup.athletes.list}
        referees={setup.referees.list}
        leftSide={leftSide}
        onScore={onScore}
      />
    ),
    accounts: <AccountSetup accounts={setup.accounts} username={username} />,
  };

  return (
    <div className={classes.setup}>
      <div className={classes.top}>
        <h1 className={classes.heading}>{t("control.views.admin")}</h1>
        {bouts.kind === "loaded" && running === undefined && (
          <ViewNav
            label={t("setup.sections.label")}
            views={sections.map((view) => ({
              view,
              label: t(`setup.sections.${view}`),
            }))}
            currentView={section}
            onViewChange={setSection}
          />
        )}
      </div>
      {/* Until the bouts are read, whether one is in progress is not known. */}
      {bouts.kind !== "loaded" && (
        <Listed listing={bouts} empty="" onRetry={checkAgain}>
          {() => null}
        </Listed>
      )}
      {bouts.kind === "loaded" && bouts.isStale && (
        <div className={classes.locked}>
          <ProblemNotice>{t("setup.unchecked")}</ProblemNotice>
          {running === undefined && (
            <div>
              <Button onClick={checkAgain}>{t("setup.checkAgain")}</Button>
            </div>
          )}
        </div>
      )}
      {running !== undefined && (
        <section className={classes.locked}>
          <p className={classes.reason}>{t("setup.locked")}</p>
          <BoutSides aka={running.aka} ao={running.ao} leftSide={leftSide} />
          <div className={classes.actions}>
            <Button
              look="primary"
              onClick={() => {
                onScore(running.id);
              }}
            >
              {t("setup.goToBout")}
            </Button>
            <Button onClick={checkAgain}>{t("setup.checkAgain")}</Button>
          </div>
        </section>
      )}
      {bouts.kind === "loaded" &&
        // Hidden, not unmounted: what is half typed stays while another is open, or a bout runs.
        sections.map((name) => (
          <Activity
            key={name}
            mode={
              running === undefined && name === section ? "visible" : "hidden"
            }
          >
            <div>{content[name]}</div>
          </Activity>
        ))}
    </div>
  );
}
