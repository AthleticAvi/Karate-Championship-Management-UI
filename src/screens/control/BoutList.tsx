import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  arrangeBouts,
  boutEnding,
  boutNames,
  type Bout,
  type BoutEnding,
} from "../../business/bout.ts";
import type { GameStatus, SideName } from "../../business/game.ts";
import { findByName } from "../../business/person.ts";
import type { Listing } from "../../data/listingStore.ts";
import classes from "./BoutList.module.css";
import { BoutSides } from "./BoutSides.tsx";
import { Listed } from "./Listed.tsx";
import { TextField } from "./TextField.tsx";

type BoutListProps = {
  readonly listing: Listing<Bout>;
  readonly empty: string;
  readonly leftSide: SideName;
  readonly onRetry: () => void;
  /** Makes each row a button. */
  readonly onChoose?: (bout: Bout) => void;
  /** What a row offers at its end, where it is not a button. */
  readonly action?: (bout: Bout) => ReactNode;
};

/** The bouts found by an athlete's name: those in progress, those waiting, then the finished. */
export function BoutList({
  listing,
  empty,
  leftSide,
  onRetry,
  onChoose,
  action,
}: BoutListProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  return (
    <Listed listing={listing} empty={empty} onRetry={onRetry}>
      {(items) => {
        const found = findByName(items, typed, boutNames);
        // The groups keep the order of the bouts, not of the search.
        const { inProgress, waiting, finished } = arrangeBouts(
          items.filter((bout) => found.includes(bout)),
        );
        const rows = (bouts: readonly Bout[]) => (
          <ul className={classes.list}>
            {bouts.map((bout) => (
              <li key={bout.id} className={classes.item}>
                <BoutRow bout={bout} leftSide={leftSide} onChoose={onChoose} />
                {action?.(bout)}
              </li>
            ))}
          </ul>
        );
        return (
          <div className={classes.bouts}>
            <div className={classes.search}>
              <TextField
                type="search"
                label={t("listing.search")}
                value={typed}
                onChange={({ target }) => {
                  setTyped(target.value);
                }}
              />
            </div>
            {found.length === 0 && (
              <p role="status" className={classes.quiet}>
                {t("listing.noMatch")}
              </p>
            )}
            {inProgress.length > 0 && (
              <section>
                <h3 className={classes.heading}>{t("bouts.inProgress")}</h3>
                {rows(inProgress)}
              </section>
            )}
            {waiting.length > 0 && (
              <section>
                <h3 className={classes.heading}>{t("bouts.waiting")}</h3>
                {rows(waiting)}
              </section>
            )}
            {finished.length > 0 && (
              // Open while searching, or a match in it would stay unseen.
              <details
                key={String(typed !== "")}
                className={classes.finished}
                open={typed !== ""}
              >
                <summary className={classes.summary}>
                  {t("bouts.finished", { total: finished.length })}
                </summary>
                {rows(finished)}
              </details>
            )}
          </div>
        );
      }}
    </Listed>
  );
}

type BoutRowProps = {
  readonly bout: Bout;
  readonly leftSide: SideName;
  readonly onChoose: ((bout: Bout) => void) | undefined;
};

function BoutRow({ bout, leftSide, onChoose }: BoutRowProps) {
  const { t } = useTranslation();
  const ending = boutEnding(bout);
  const content = (
    <>
      <BoutSides
        aka={bout.aka}
        ao={bout.ao}
        leftSide={leftSide}
        winner={ending?.kind === "won" ? ending.winner : undefined}
      />
      {/* Those not started have a heading that says so. */}
      {bout.status !== "NOT_STARTED" && (
        <span
          className={classes.status}
          data-ending={ending !== undefined && ending.kind !== "won"}
        >
          {t(statusKey(bout.status, ending))}
        </span>
      )}
    </>
  );
  return onChoose === undefined ? (
    <div className={classes.row}>{content}</div>
  ) : (
    <button
      type="button"
      className={classes.choice}
      onClick={() => {
        onChoose(bout);
      }}
    >
      {content}
    </button>
  );
}

function statusKey(
  status: Exclude<GameStatus, "NOT_STARTED">,
  ending: BoutEnding | undefined,
) {
  switch (status) {
    case "FIGHTING":
      return "bouts.status.fighting";
    case "TIME_UP":
      return "bouts.status.timeUp";
    case "DECIDED":
      return "bouts.status.decided";
    case "VOIDED":
      return "bouts.status.voided";
    case "APPROVED":
      switch (ending?.kind) {
        case "draw":
          return "terms.meaning.hikiwake";
        case "bothDisqualified":
          return "terms.meaning.doubleDisqualification";
        // The winner is tagged on their side.
        case "won":
        case "voided":
        case undefined:
          return "bouts.status.approved";
      }
  }
}
