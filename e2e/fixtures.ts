import { test as base } from "@playwright/test";

export type Credentials = {
  readonly username: string;
  readonly password: string;
};

export type SuiteOptions = {
  readonly adminCredentials: Credentials;
  readonly backendControlUrl: string;
};

// https://playwright.dev/docs/test-parameterize: options the config sets.
export const test = base.extend<SuiteOptions>({
  // The Admin the backend creates on the suite's fresh database: see playwright.config.ts.
  adminCredentials: [{ username: "", password: "" }, { option: true }],
  // Takes POST /stop and /start: see scripts/e2eBackend.ts. None for a backend already running.
  backendControlUrl: ["", { option: true }],
});

export { expect } from "@playwright/test";
