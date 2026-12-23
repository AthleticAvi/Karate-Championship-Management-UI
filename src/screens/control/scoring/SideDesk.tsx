import { useTranslation } from "react-i18next";
import type { Press } from "../../../business/boutAction.ts";
import { isOver } from "../../../business/boutAction.ts";
import {
  highestPenalty,
  nextPenalty,
  undoTarget,
} from "../../../business/boutLog.ts";
import type { Game, SideName } from "../../../business/game.ts";
import { keysOf, scoreLevels } from "../../../business/keyMap.ts";
import { penaltySteps, standing } from "../../../business/scoreboard.ts";
import type { Settings } from "../../../business/settings.ts";
import { formatNumber } from "../../shared/digits.ts";
import { PenaltyLadder } from "../../shared/PenaltyLadder.tsx";
import { SideMarker } from "../../shared/SideMarker.tsx";
import { Term } from "../../shared/Term.tsx";
import { UndoMark } from "../UndoMark.tsx";
import { EntryTerm } from "./EntryTerm.tsx";
import { PressButton } from "./PressButton.tsx";
import classes from "./SideDesk.module.css";
import {
  penaltyKey,
  scoreKey,
  sideKey,
  useAskedText,
} from "./useAskedText.tsx";

type SideDeskProps = {
  readonly side: SideName;
  /** The keys go by the side of the screen. */
  readonly leftSide: SideName;
  readonly game: Game;
  readonly digits: Settings["digits"];
  readonly onPress: (press: Press) => void;
};

/**
 * One athlete's half: who, how they stand, and everything that can be given to them. The rows are
 * the keyboard's, Senshu above the scores and the penalties below, so a button sits as its key does.
 */
export function SideDesk({
  side: name,
  leftSide,
  game,
  digits,
  onPress,
}: SideDeskProps) {
  const { t } = useTranslation();
  const { entryText } = useAskedText();
  const key = sideKey(name);
  const side = game[key];
  const over = isOver(game);
  const next = nextPenalty(game, name);
  const hasOtherSenshu = (name === "AKA" ? game.ao : game.aka).hasSenshu;
  const target = undoTarget(game, name);
  // The keys take back the newest entry of the bout, so they show on the side that holds it.
  const isNewest = undoTarget(game)?.content.side === name;
  const own = (press: Press) =>
    ({ look: "side", onPress, press, keys: keysOf(press, leftSide) }) as const;
  return (
    <section
      className={classes[name === leftSide ? "left" : "right"]}
      aria-label={t(`terms.japanese.${key}`)}
      data-side={name}
      data-standing={standing(game, name)}
    >
      <header className={classes.header}>
        <span className={classes.label}>
          <SideMarker side={name} />
          <Term text={t(`terms.japanese.${key}`)} />
        </span>
        <span className={classes.name} dir="auto">
          {side.athlete?.name ?? t(`terms.meaning.${key}`)}
        </span>
        <output className={classes.total} aria-label={t("scoringDesk.total")}>
          {formatNumber(side.total, digits)}
        </output>
      </header>
      <div className={classes.row}>
        <PressButton
          {...own({ kind: "senshu", side: name })}
          isPressed={side.hasSenshu}
          isOff={over || hasOtherSenshu}
        >
          <Term text={t("terms.japanese.senshu")} />
        </PressButton>
        <div className={classes.ladder}>
          <PenaltyLadder steps={penaltySteps(side, game.chuiLimit)} />
        </div>
      </div>
      <div className={classes.scores}>
        {scoreLevels.map((level) => (
          <PressButton
            {...own({ kind: "score", side: name, level })}
            key={level}
            size="large"
            isOff={over}
          >
            <span className={classes.score}>
              <Term text={t(`terms.japanese.${scoreKey(level)}`)} />
              <span className={classes.meaning}>
                <Term
                  text={t(`terms.meaning.${scoreKey(level)}`)}
                  weight="plain"
                />
              </span>
            </span>
          </PressButton>
        ))}
      </div>
      <div className={classes.penalties}>
        <PressButton
          {...own({ kind: "nextPenalty", side: name })}
          isOff={over || next === undefined}
        >
          {next === undefined ? (
            t("scoringDesk.nextPenalty")
          ) : (
            <Term text={t(`terms.japanese.${penaltyKey(next)}`)} />
          )}
        </PressButton>
        <PressButton
          {...own({ kind: "previousPenalty", side: name })}
          isOff={over || highestPenalty(game, name) === undefined}
          label={t("scoringDesk.previousPenalty")}
        >
          {t("scoringDesk.remove")}
        </PressButton>
      </div>
      <PressButton
        {...own({ kind: "undo", side: name })}
        keys={isNewest ? keysOf({ kind: "undo" }, leftSide) : []}
        isOff={over || target === undefined}
        label={
          target &&
          t("scoringDesk.undoEntry", { entry: entryText(target.content) })
        }
      >
        <span className={classes.undo}>
          <UndoMark />
          {t("scoringDesk.undo")}
          {target !== undefined && <EntryTerm content={target.content} />}
        </span>
      </PressButton>
    </section>
  );
}
