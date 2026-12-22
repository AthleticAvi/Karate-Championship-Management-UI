import { useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Bout } from "../../business/bout.ts";
import type { Settings } from "../../business/settings.ts";
import type { ChosenBoutStore } from "../../data/chosenBoutStore.ts";
import type { ListingStore } from "../../data/listingStore.ts";
import { BoutList } from "./BoutList.tsx";
import classes from "./Scoring.module.css";
import type { ControlScoring } from "./scoring/ports.ts";
import { ScoringDesk } from "./scoring/ScoringDesk.tsx";

type ScoringProps = {
  readonly bouts: ListingStore<Bout>;
  readonly chosenBout: ChosenBoutStore;
  readonly scoring: ControlScoring;
  readonly settings: Settings;
  readonly canOverrule: boolean;
};

/** The bout being scored, or the list to pick it from. For a scorekeeper and an admin alike. */
export function Scoring({
  bouts,
  chosenBout,
  scoring: { bout: scoredBout, openDisplay },
  settings,
  canOverrule,
}: ScoringProps) {
  const bout = useSyncExternalStore(
    scoredBout.subscribe,
    scoredBout.getSnapshot,
  );
  return bout === undefined ? (
    <BoutChoice
      bouts={bouts}
      leftSide={settings.leftSide}
      onChoose={chosenBout.choose}
    />
  ) : (
    // A bout starts with nothing of the one before it, such as an open question.
    <ScoringDesk
      key={bout.boutId}
      bout={bout}
      settings={settings}
      canOverrule={canOverrule}
      openDisplay={openDisplay}
      onAnother={chosenBout.clear}
    />
  );
}

type BoutChoiceProps = {
  readonly bouts: ListingStore<Bout>;
  /** The side on the left of the display. */
  readonly leftSide: Settings["leftSide"];
  readonly onChoose: (boutId: string) => void;
};

function BoutChoice({ bouts, leftSide, onChoose }: BoutChoiceProps) {
  const { t } = useTranslation();
  const { reload } = bouts;
  const listing = useSyncExternalStore(bouts.subscribe, bouts.getSnapshot);
  // Read again each time it is shown: a bout may have been added or renamed since.
  useEffect(() => {
    void reload();
  }, [reload]);
  return (
    <div className={classes.scoring}>
      <h1 className={classes.heading}>{t("scoring.pickTitle")}</h1>
      <BoutList
        listing={listing}
        empty={t("scoring.noBouts")}
        leftSide={leftSide}
        onRetry={() => {
          void reload();
        }}
        onChoose={({ id }) => {
          onChoose(id);
        }}
      />
    </div>
  );
}
