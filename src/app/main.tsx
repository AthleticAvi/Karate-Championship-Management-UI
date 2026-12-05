import { LazyMotion } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "../design-system/base.css";
import "../design-system/roles.css";
import "./theme.css";
import { App } from "./App.tsx";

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

// strict: a `motion` component inside throws, in development only; the lint rule against
// importing one holds in every build. Only `m` components keep the features lazy.
createRoot(root).render(
  <StrictMode>
    <LazyMotion features={loadMotionFeatures} strict>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </LazyMotion>
  </StrictMode>,
);
