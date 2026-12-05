/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
// The arrow returns the object directly: Vitest's threshold update edits only that shape.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // https://vite.dev/guide/features#css-modules
  css: {
    modules: {
      // Class names are kebab-case in CSS and read as camelCase properties of the default import,
      // the import vite/client types. Only the camelCase name is exported.
      localsConvention: "camelCaseOnly",
    },
  },
  server: {
    // The backend listens on IPv4 only, and "localhost" may resolve to IPv6 first.
    host: "127.0.0.1",
    strictPort: true,
    proxy: {
      // Only the API tree, so a client path that merely starts with "api" is not forwarded.
      "/api/": backendUrl(mode),
    },
  },
  // https://vitest.dev/config/
  test: {
    // The unit suite: logic only, no DOM. The suffix selects the suite.
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    coverage: {
      provider: "v8",
      // Without include, only files a test imports are measured, and an untested file is
      // invisible. Components (.tsx) render, which a Node unit test cannot do.
      include: ["src/**/*.ts", "scripts/**/*.ts"],
      exclude: ["**/*.test.ts", "**/*.d.ts"],
      thresholds: {
        // The floor only rises: Vitest raises these when coverage beats them.
        autoUpdate: (threshold: number) => Math.floor(threshold),
        lines: 100,
        functions: 100,
        branches: 97,
        statements: 100,
      },
    },
  },
}));

function backendUrl(mode: string): string {
  // No prefix: BACKEND_URL configures the dev proxy and must never reach the client bundle.
  // "." is the working directory, as process.cwd() would give, without needing Node's types.
  const env = loadEnv(mode, ".", "");
  // An empty value, as copied from .env.example, means unset.
  return env.BACKEND_URL || "http://127.0.0.1:8787";
}
