import { test as base } from "@playwright/test";

export type Credentials = {
  readonly username: string;
  readonly password: string;
};

// https://playwright.dev/docs/test-parameterize: an option the config sets.
export const test = base.extend<{ adminCredentials: Credentials }>({
  // The Admin the backend creates on the suite's fresh database: see playwright.config.js.
  adminCredentials: [{ username: "", password: "" }, { option: true }],
});

export { expect } from "@playwright/test";
