// The end-to-end suite: the built UI, served by the real backend, in Edge. Local only: CI cannot
// reach the backend. https://playwright.dev/docs/test-configuration

import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { SuiteOptions } from "./e2e/fixtures.ts";

// The backend's local profile: IPv4 only, so never "localhost".
const backendUrl = "http://127.0.0.1:8787";
// Where scripts/e2eBackend.ts is told to stop the backend and to start it again.
const controlPort = "8788";

// A backend already running is reused only when the environment names the database and Admin it
// was started with. Read before the values below are generated.
const reuse = Boolean(
  process.env.E2E_DATABASE &&
  process.env.E2E_ADMIN_USERNAME &&
  process.env.E2E_ADMIN_PASSWORD,
);

if (!process.env.BACKEND_DIR) {
  throw new Error(
    "Set BACKEND_DIR to the backend repo's folder: the suite starts the backend from there.",
  );
}

// A fresh database and its first Admin, generated once per run so the suite never touches anyone's
// data. Each worker loads this file again and inherits the runner's environment, so `??=` keeps the
// values the backend was started with.
process.env.E2E_DATABASE ??= `ui-e2e-${randomUUID()}`;
process.env.E2E_ADMIN_USERNAME ??= `e2e-${randomUUID()}`;
process.env.E2E_ADMIN_PASSWORD ??= randomUUID();
// None for a reused backend: it is not the suite's to stop. A worker would take every one for reused.
process.env.E2E_BACKEND_CONTROL ??= reuse
  ? ""
  : `http://127.0.0.1:${controlPort}`;

export default defineConfig<SuiteOptions>({
  testDir: "e2e",
  // The suffix selects the suite.
  testMatch: "**/*.e2e.ts",
  // One backend and one database for every test, and setup is locked while any bout is in progress.
  workers: 1,
  // Always: the suite runs locally only, so a CI-only guard would never apply.
  forbidOnly: true,
  use: {
    baseURL: backendUrl,
    // Read by the tests through the option in e2e/fixtures.ts.
    adminCredentials: {
      username: process.env.E2E_ADMIN_USERNAME,
      password: process.env.E2E_ADMIN_PASSWORD,
    },
    backendControlUrl: process.env.E2E_BACKEND_CONTROL,
  },
  projects: [
    {
      name: "edge",
      use: { ...devices["Desktop Edge"], channel: "msedge" },
    },
  ],
  // https://playwright.dev/docs/test-webserver
  webServer: {
    name: "backend",
    // Builds the UI, then runs the backend from its source.
    command: `npm run build && node scripts/e2eBackend.ts ${controlPort}`,
    // Answers 503 until the datastore is reachable, and the first Admin is created before that.
    url: `${backendUrl}/actuator/health/readiness`,
    // Otherwise a backend already listening fails the run: it was not started with these settings.
    reuseExistingServer: reuse,
    // A cold build of both.
    timeout: 300_000,
    env: {
      UI_LOCATION: new URL("dist/", import.meta.url).href,
      MONGO_DB: process.env.E2E_DATABASE,
      ADMIN_USERNAME: process.env.E2E_ADMIN_USERNAME,
      ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD,
    },
  },
});
