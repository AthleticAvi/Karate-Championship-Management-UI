import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { msw } from "msw/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { configDefaults } from "vitest/config";

// The page's surface is in the stylesheet and the chosen theme in the script, so a page painted
// between the two would flash the default theme. Vite writes the script's tag itself and keeps no
// attribute of index.html's, so this adds it to the built page. Checked by e2e/servedUi.e2e.ts.
// https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script#blocking
const scriptBeforeFirstPaint: Plugin = {
  name: "script-before-first-paint",
  transformIndexHtml: {
    order: "post",
    handler: (html) =>
      html.replace(
        '<script type="module"',
        '<script blocking="render" type="module"',
      ),
  },
};

const picturesOfLooks = "src/app/looks.int.test.tsx";

// Made anew for each suite: Vitest writes to it. https://vitest.dev/config/browser/playwright
function edge() {
  return {
    enabled: true,
    headless: true,
    // Edge, the target browser. Playwright drives the installed one.
    provider: playwright({ launchOptions: { channel: "msedge" } }),
    instances: [{ browser: "chromium" as const }],
  };
}

// https://vite.dev/config/
// The arrow returns the object directly: Vitest's threshold update edits only that shape.
export default defineConfig(({ mode }) => ({
  plugins: [react(), scriptBeforeFirstPaint],
  // https://vite.dev/guide/features#css-modules
  css: {
    modules: {
      // Class names are kebab-case in CSS and read as camelCase properties of the default import,
      // the import vite/client types. Only the camelCase name is exported.
      localsConvention: "camelCaseOnly",
    },
  },
  // https://vite.dev/config/build-options#build-target
  build: {
    // The one browser it runs in. For the older default, the build rewrites :dir() to a list of
    // :lang(), which reads the page's language and not the text's own direction.
    target: "edge120",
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
  // https://vitest.dev/config/ and https://vitest.dev/guide/projects
  test: {
    // The suffix selects the suite. Each project inherits the root config, plugins included.
    projects: [
      {
        test: {
          // The unit suite: logic only, no DOM.
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
          // The unit suffix also matches the integration one. Setting exclude replaces the default.
          exclude: [...configDefaults.exclude, "src/**/*.int.test.ts"],
        },
      },
      {
        // Serves MSW's worker script to the test page. Never in the root plugins: in this mode
        // the plugin also writes the script into the build.
        plugins: [msw({ mode: "worker-only" })],
        test: {
          // The integration suite: screens and gateways together in a real browser, the network
          // mocked at its boundary by MSW.
          name: "integration",
          include: ["src/**/*.int.test.{ts,tsx}"],
          exclude: [...configDefaults.exclude, picturesOfLooks],
          browser: edge(),
        },
      },
      {
        plugins: [msw({ mode: "worker-only" })],
        test: {
          // Pictures of every theme, compared with an earlier commit's on the same machine, so they
          // are not in git: "Pictures of every theme" in src/app/README.md.
          name: "looks",
          include: [picturesOfLooks],
          // Edge now and then draws a dashed edge a little apart; a change stays one every time.
          retry: 2,
          browser: {
            ...edge(),
            expect: {
              // https://vitest.dev/guide/browser/visual-regression-testing
              toMatchScreenshot: {
                resolveScreenshotPath: ({ root, arg, ext }) =>
                  join(root, ".looks", `${arg}${ext}`),
                resolveDiffPath: ({ root, arg, ext }) =>
                  join(root, ".looks", "changed", `${arg}${ext}`),
              },
            },
          },
        },
      },
    ],
    coverage: {
      provider: "v8",
      // Without include, only files a test imports are measured, and an untested file is
      // invisible. Components (.tsx) render, which a Node unit test cannot do: the integration
      // suite runs them. Coverage measures the unit suite only, with its support code left out.
      include: ["src/**/*.ts", "scripts/**/*.ts"],
      exclude: [
        "**/*.test.ts",
        "**/*.d.ts",
        "src/app/testing/**",
        // The thin shells around the tested modules: they only read input and exit.
        "scripts/check*.ts",
        "scripts/syncApiSpec.ts",
        // Starts and kills processes: the end-to-end suite runs it.
        "scripts/e2eBackend.ts",
      ],
      thresholds: {
        // The floor only rises: Vitest raises these when coverage beats them.
        autoUpdate: (threshold: number) => Math.floor(threshold),
        lines: 100,
        functions: 100,
        branches: 99,
        statements: 100,
      },
    },
  },
}));

function backendUrl(mode: string): string {
  // No prefix: BACKEND_URL configures the dev proxy and must never reach the client bundle.
  const env = loadEnv(mode, process.cwd(), "");
  // An empty value, as copied from .env.example, means unset.
  return env.BACKEND_URL || "http://127.0.0.1:8787";
}
