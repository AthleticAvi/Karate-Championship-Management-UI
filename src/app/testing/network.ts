import { setupWorker } from "msw/browser";
import { test as base } from "vitest";

// https://mswjs.io/docs/recipes/vitest-browser-mode: the worker answers the page's requests from
// the handlers a test gives it. The msw/vite plugin in vite.config.ts serves its script.
const worker = setupWorker();

/**
 * `test` with the network mocked at its boundary. A request no handler answers fails the test.
 * Each test adds its handlers with `network.use`; they are removed after it.
 */
export const test = base
  // Once per file: MSW 3 throws when a started worker is started again.
  .extend("network", { scope: "file", auto: true }, async () => {
    await worker.start({ quiet: true, onUnhandledFrame: "error" });
    return worker;
  })
  .extend("handlers", { auto: true }, ({ network }, { onCleanup }) => {
    onCleanup(() => {
      network.resetHandlers();
    });
    return network;
  });
