import { useTranslation } from "react-i18next";
import type { Game, Result } from "../../business/game.ts";
import type { MainClock as Clock } from "../../business/mainClock.ts";
import { boutState } from "../../business/scoreboard.ts";
import type { Settings } from "../../business/settings.ts";
import type { ReadableStore } from "../../data/store.ts";
import classes from "./ClockBlock.module.css";
import { MainClock } from "./MainClock.tsx";
import { Term } from "./Term.tsx";

type ClockBlockProps = {
  readonly game: Game;
  readonly clock: ReadableStore<Clock | undefined>;
  readonly isInterrupted: boolean;
  readonly settings: Settings;
};

/**
 * The clock between the scores. The block grows into slots kept free for it: down for the bout's
 * state, up for a lost connection. The clock itself never moves.
 */
export function ClockBlock({
  game,
  clock,
  isInterrupted,
  settings,
}: ClockBlockProps) {
  const { t } = useTranslation();
  const state = boutState(game);
  return (
    <div className={classes.block}>
      {isInterrupted && (
        <p className={classes.notice} role="status">
          <Term text={t("scoreboard.connectionLost")} weight="plain" />
        </p>
      )}
      <div className={classes.clock}>
        <MainClock clock={clock} status={game.status} settings={settings} />
      </div>
      {state !== undefined && (
        <p className={classes.state}>
          {state.kind === "ended" ? (
            <Reason reason={state.reason} />
          ) : (
            <Term text={t(`scoreboard.${state.kind}`)} />
          )}
        </p>
      )}
    </div>
  );
}

type ReasonProps = {
  readonly reason: Result["reason"];
};

/** Why the bout ended: the Japanese term, where there is one, and what it means here. */
function Reason({ reason }: ReasonProps) {
  const { t } = useTranslation();
  switch (reason) {
    case "LEAD":
      return <Term text={t("terms.meaning.lead")} />;
    case "POINTS":
      return <Term text={t("terms.meaning.points")} />;
    case "DOUBLE_DISQUALIFICATION":
      return <Term text={t("terms.meaning.doubleDisqualification")} />;
    // The most Ippon, or the most Waza-ari: not the one score the translation names.
    case "IPPON":
      return <Term text={t("terms.japanese.ippon")} />;
    case "WAZA_ARI":
      return <Term text={t("terms.japanese.wazaAri")} />;
    case "SENSHU":
      return withMeaning(t("terms.japanese.senshu"), t("terms.meaning.senshu"));
    case "HANTEI":
      return withMeaning(t("terms.japanese.hantei"), t("terms.meaning.hantei"));
    case "HIKIWAKE":
      return withMeaning(
        t("terms.japanese.hikiwake"),
        t("terms.meaning.hikiwake"),
      );
    case "KIKEN":
      return withMeaning(t("terms.japanese.kiken"), t("terms.meaning.kiken"));
    // The full translations do not fit beside the scores.
    case "HANSOKU":
      return withMeaning(
        t("terms.japanese.hansoku"),
        t("terms.meaning.disqualification"),
      );
    case "SHIKKAKU":
      return withMeaning(
        t("terms.japanese.shikkaku"),
        t("terms.meaning.disqualification"),
      );
  }
}

function withMeaning(japanese: string, meaning: string) {
  return (
    <>
      <Term text={japanese} />
      <Term text={meaning} weight="plain" />
    </>
  );
}
