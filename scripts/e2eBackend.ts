// Runs the backend for the end-to-end suite, and stops and starts it again when a test asks, so a
// test sees what a power cut does. playwright.config.ts starts it, and passes its settings on.
//
// Usage: node scripts/e2eBackend.ts <control port>, then POST /stop or /start on that port.

import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { argv, env, exit } from "node:process";

const backendDir = env.BACKEND_DIR ?? "";

let backend: ChildProcess | undefined;

function start(): void {
  if (backend !== undefined) {
    return;
  }
  // From its source, with the profile of the offline laptop. Maven is a script: it needs a shell.
  const started = spawn(
    `mvn --quiet --file "${backendDir}" spring-boot:run -Dspring-boot.run.profiles=local`,
    { shell: true, stdio: "inherit" },
  );
  backend = started;
  started.on("exit", (code) => {
    // Not asked to stop: the suite fails at once instead of waiting for it.
    if (backend === started) {
      exit(code ?? 1);
    }
  });
}

/** At once and with all it started, as a power cut would: no shutdown hook runs. */
async function stop(): Promise<void> {
  const running = backend;
  if (running?.pid === undefined) {
    return;
  }
  backend = undefined;
  const exited = once(running, "exit");
  // Windows, the machine this runs on. https://learn.microsoft.com/windows-server/administration/windows-commands/taskkill
  execFileSync("taskkill", ["/pid", String(running.pid), "/t", "/f"]);
  await exited;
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
}).listen(Number(argv[2]), "127.0.0.1");

start();
