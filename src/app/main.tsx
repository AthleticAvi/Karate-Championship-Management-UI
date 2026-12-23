import { LazyMotion, type FeatureBundle } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, matchPath } from "react-router";
import "../design-system/base.css";
import "./theme.css";
import "./corners.css";
import "./page.css";
import { createApiClient } from "../gateways/apiClient.ts";
import { listenForChosenGame } from "../gateways/chosenGame.ts";
import { createStoredSettings } from "../gateways/storedSettings.ts";
import { durationMs } from "../screens/shared/motionTokens.ts";
import type { Settings, Theme } from "../business/settings.ts";
import { App } from "./App.tsx";
import { createControlScoring } from "./controlScoring.ts";
import { createControlSetup } from "./controlSetup.ts";
import { createControlSession } from "./controlSession.ts";
import { createDisplayedGame } from "./displayedGame.ts";
import { followLanguage } from "./documentLanguage.ts";
import { startI18n } from "./i18n.ts";
import { cueClock, openLiveGame } from "./liveGame.ts";
import {
  createRunTimeSettings,
  followSettingsLanguage,
  followSettingsLook,
} from "./runTimeSettings.ts";
import { loadThemeFonts } from "./themeFonts.ts";

// Every theme there is, so a new one is loaded by being there.
import.meta.glob("./themes/*.css", { eager: true });

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html has no element with id 'root' to render into");
}

// How long the page waits before it asks for the features again.
const retryDelayMs = 3000;

// A dynamic import, so the bundler splits the features into their own chunk. LazyMotion asks once
// and says nothing of a failure, which would leave a display open all day without its animations.
async function loadMotionFeatures(): Promise<FeatureBundle> {
  try {
    return (await import("./motionFeatures.ts")).domAnimation;
  } catch (error) {
    console.error(error);
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    return loadMotionFeatures();
  }
}

const page = document.documentElement;
const shownWindow =
  matchPath("/display", window.location.pathname) === null
    ? "control"
    : "display";

/** What a name comes to under a theme, whichever is on the page. */
function themeValue(theme: Theme, name: string): string {
  const probe = document.createElement("div");
  probe.dataset.theme = theme;
  document.body.append(probe);
  const value = getComputedStyle(probe).getPropertyValue(name);
  probe.remove();
  return value;
}

/** The fonts of what this window shows: the display, or the control window and its preview of it. */
function loadShownFonts({ theme, displayTheme, digits }: Settings) {
  return loadThemeFonts(
    shownWindow === "display" ? [displayTheme] : [theme, displayTheme],
    digits,
    { valueOf: themeValue, fonts: document.fonts },
  );
}

// Once per page load, before the first render, so the first frame is already translated, in the
// stored language. index.html starts as Arabic, right to left, for the paint before this runs.
const settings = createRunTimeSettings(createStoredSettings(), loadShownFonts);
// Before anything is waited for: the page paints nothing until this has run (vite.config.ts), so
// no other look shows first.
followSettingsLook(settings, shownWindow, page);
// The first render waits for its fonts too, so no text shows in another one and then jumps.
const [translations] = await Promise.all([
  startI18n(settings.getSnapshot().language),
  loadShownFonts(settings.getSnapshot()),
]);
followSettingsLanguage(settings, translations);
followLanguage(translations, page);

const controlSession = createControlSession();
const controlSetup = createControlSetup(controlSession.client);
const controlScoring = createControlScoring(
  controlSession.client,
  controlSetup.chosenBout,
);

// Connects once the display window reads it, so the control window opens nothing here.
const publicClient = createApiClient();
const displayedGame = createDisplayedGame({
  openGame: (gameId) => openLiveGame(publicClient, gameId),
  listenForChosenGame,
  cueClock,
  cueTiming: {
    bannerMs: durationMs("--duration-banner"),
    bannerMinMs: durationMs("--duration-banner-min"),
  },
  // For development and tests: /display?game=<id> shows a game with no control window open.
  firstGameId:
    new URLSearchParams(window.location.search).get("game") ?? undefined,
});

// Only `m` components keep the features lazy. strict throws on a `motion` component only where a
// `process` global exists, never in the page: the lint rule against importing one is the check.
createRoot(root).render(
  <StrictMode>
    <LazyMotion features={loadMotionFeatures} strict>
      <BrowserRouter>
        <App
          controlSession={controlSession}
          controlSetup={controlSetup}
          controlScoring={controlScoring}
          displayedGame={displayedGame}
          settings={settings}
        />
      </BrowserRouter>
    </LazyMotion>
  </StrictMode>,
);
