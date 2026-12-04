import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // No prefix: BACKEND_URL configures the dev proxy and must never reach the client bundle.
  // "." is the working directory, as process.cwd() would give, without needing Node's types.
  const env = loadEnv(mode, ".", "");
  // An empty value, as copied from .env.example, means unset.
  const backendUrl = env.BACKEND_URL || "http://127.0.0.1:8787";

  return {
    plugins: [react()],
    server: {
      // The backend listens on IPv4 only, and "localhost" may resolve to IPv6 first.
      host: "127.0.0.1",
      strictPort: true,
      proxy: {
        // Only the API tree, so a client path that merely starts with "api" is not forwarded.
        "/api/": backendUrl,
      },
    },
  };
});
