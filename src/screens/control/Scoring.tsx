import { useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Bout } from "../../business/bout.ts";
import type { SideName } from "../../business/game.ts";
import type { ChosenBoutStore } from "../../data/chosenBoutStore.ts";
import type { ListingStore } from "../../data/listingStore.ts";
import { BoutList } from "./BoutList.tsx";
import { BoutSides } from "./BoutSides.tsx";
import { Button } from "./Button.tsx";
import { Listed } from "./Listed.tsx";
import { ProblemNotice } from "./ProblemNotice.tsx";
import classes from "./Scoring.module.css";

type ScoringProps = {
  readonly bouts: ListingStore<Bout>;
  readonly chosenBout: ChosenBoutStore;
  /** The side on the left of the display. */
  readonly leftSide: SideName;
};

/** The bout being scored, or the list to pick it from. For a scorekeeper and an admin alike. */
export function Scoring({ bouts, chosenBout, leftSide }: ScoringProps) {
  const { t } = useTranslation();
  const { reload } = bouts;
  const listing = useSyncExternalStore(bouts.subscribe, bouts.getSnapshot);
  const chosenId = useSyncExternalStore(
    chosenBout.subscribe,
    chosenBout.getSnapshot,
  );
  // Read again for each choice: a bout may have been added or renamed since.
  useEffect(() => {
    void reload();
  }, [reload, chosenId]);

  const retry = () => {
    void reload();
  };
  return (
    <div className={classes.scoring}>
      <h1 className={classes.heading}>
        {t(
          chosenId === undefined
            ? "scoring.pickTitle"
            : "control.views.scoring",
        )}
      </h1>
      {chosenId === undefined ? (
        <BoutList
          listing={listing}
          empty={t("scoring.noBouts")}
          leftSide={leftSide}
          onRetry={retry}
          onChoose={({ id }) => {
            chosenBout.choose(id);
          }}
        />
      ) : (
        <>
          <Listed listing={listing} empty={t("scoring.gone")} onRetry={retry}>
            {(items) => {
              const bout = items.find(({ id }) => id === chosenId);
              return bout === undefined ? (
                <ProblemNotice>{t("scoring.gone")}</ProblemNotice>
              ) : (
                <div className={classes.bout}>
                  <BoutSides aka={bout.aka} ao={bout.ao} leftSide={leftSide} />
                </div>
              );
            }}
          </Listed>
          <div>
            <Button onClick={chosenBout.clear}>{t("scoring.another")}</Button>
          </div>
        </>
      )}
    </div>
  );
}
