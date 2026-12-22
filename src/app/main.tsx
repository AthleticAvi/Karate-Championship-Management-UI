import { LazyMotion } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "../design-system/base.css";
import "../design-system/roles.css";
import "./theme.css";
import "./page.css";
import { App } from "./App.tsx";
import { createControlSetup } from "./controlSetup.ts";
import { createControlSession } from "./controlSession.ts";
import { followLanguage } from "./documentLanguage.ts";
import { startI18n } from "./i18n.ts";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html has no element with id 'root' to render into");
}

// A dynamic import, so the bundler splits the features into their own chunk.
function loadMotionFeatures() {
  return import("./motionFeatures.ts").then(
    (features) => features.domAnimation,
  );
}

// Once per page load, before the first render, so the first frame is already translated.
// index.html starts as Arabic, right to left, for the paint before this runs.
followLanguage(await startI18n(), document.documentElement);

const controlSession = createControlSession();
const controlSetup = createControlSetup(controlSession.client);

// Only `m` components keep the features lazy. strict throws on a `motion` component only where a
// `process` global exists, never in the page: the lint rule against importing one is the check.
createRoot(root).render(
  <StrictMode>
    <LazyMotion features={loadMotionFeatures} strict>
      <BrowserRouter>
        <App controlSession={controlSession} controlSetup={controlSetup} />
      </BrowserRouter>
    </LazyMotion>
  </StrictMode>,
);
