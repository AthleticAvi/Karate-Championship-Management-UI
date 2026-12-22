// Runs the backend for the end-to-end suite, and stops and starts it again when a test asks, so a
// test sees what a power cut does. playwright.config.ts starts it, and passes its settings on.
//
// Usage: node scripts/e2eBackend.ts <control port>, then POST /stop or /start on that port.

import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { env } from "node:process";

const backendDir = env.BACKEND_DIR ?? "";

let backend: ChildProcess | undefined;

function start(): void {
  // From its source, with the profile of the offline laptop. Maven is a script: it needs a shell.
  backend ??= spawn(
    `mvn --quiet --file "${backendDir}" spring-boot:run -Dspring-boot.run.profiles=local`,
    { shell: true, stdio: "inherit" },
  );
}

/** At once and with all it started, as a power cut would: no shutdown hook runs. */
async function stop(): Promise<void> {
  if (backend?.pid === undefined) {
    return;
  }
  const exited = once(backend, "exit");
  // Windows, the machine this runs on. https://learn.microsoft.com/windows-server/administration/windows-commands/taskkill
  execFileSync("taskkill", ["/pid", String(backend.pid), "/t", "/f"]);
  await exited;
  backend = undefined;
}

async function answer(path = ""): Promise<number> {
  switch (path) {
    case "/start":
      start();
      return 204;
    case "/stop":
      await stop();
      return 204;
    default:
      return 404;
  }
}

createServer((request, response) => {
  answer(request.url).then(
    (status) => response.writeHead(status).end(),
    (error: unknown) => response.writeHead(500).end(String(error)),
  );
}).listen(Number(process.argv[2]), "127.0.0.1");

start();
