// The end-to-end suite: the built UI, served by the real backend, in Edge. Local only: CI cannot
// reach the backend. https://playwright.dev/docs/test-configuration
// JavaScript, not TypeScript: it reads process.env and Node's modules, whose types are not a
// dependency of this repo.

import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";

// The backend's local profile: IPv4 only, so never "localhost".
const backendUrl = "http://127.0.0.1:8787";

// A backend already running is reused only when the environment names the database and Admin it
// was started with. Read before the values below are generated.
const reuse = Boolean(
  process.env.E2E_DATABASE &&
  process.env.E2E_ADMIN_USERNAME &&
  process.env.E2E_ADMIN_PASSWORD,
);

const backendDir = process.env.BACKEND_DIR;
if (!backendDir) {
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

export default defineConfig({
  testDir: "e2e",
  // The suffix selects the suite.
  testMatch: "**/*.e2e.ts",
  // Always: the suite runs locally only, so a CI-only guard would never apply.
  forbidOnly: true,
  use: {
    baseURL: backendUrl,
    // Read by the tests through the option in e2e/fixtures.ts.
    adminCredentials: {
      username: process.env.E2E_ADMIN_USERNAME,
      password: process.env.E2E_ADMIN_PASSWORD,
    },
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
    // Builds the UI, then runs the backend from its source with the profile of the offline laptop.
    command: `npm run build && mvn --quiet --file "${backendDir}" spring-boot:run -Dspring-boot.run.profiles=local`,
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
