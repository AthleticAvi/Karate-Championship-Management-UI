import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Settings } from "../../business/settings.ts";
import type { ReadableStore } from "../../data/store.ts";
import { Scoreboard, type FollowedGame } from "../shared/Scoreboard.tsx";
import classes from "./DisplayWindow.module.css";

type DisplayWindowProps = {
  /** The game to show, connected for as long as this window reads it. */
  readonly displayedGame: ReadableStore<FollowedGame | undefined>;
  readonly settings: Settings;
};

/** The audience's window: the scoreboard, edge to edge. */
export function DisplayWindow({ displayedGame, settings }: DisplayWindowProps) {
  const { t } = useTranslation();
  const followed = useSyncExternalStore(
    displayedGame.subscribe,
    displayedGame.getSnapshot,
  );
  return (
    <main className={classes.window}>
      <title>{t("scoreboard.title")}</title>
      <Scoreboard followed={followed} settings={settings} />
    </main>
  );
}
