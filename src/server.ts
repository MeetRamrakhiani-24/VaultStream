import { createServer } from "node:http";
import app from "./app";
import { env } from "./config/env";
import { initializeStorage } from "./storage/storage-init";
import { attachAuditWriter } from "./services/audit.service";

async function startServer(): Promise<void> {
  await initializeStorage();

  attachAuditWriter();

  const server = createServer(app);             

  server.on("error", (error: Error) => {
    console.error("HTTP server error", error);
    process.exitCode = 1;
  });

  server.listen(env.port, () => {
    console.info(`VaultStream listening on http://localhost:${env.port}`);

    let shutdownStarted = false;

    const shutdown = (signal: NodeJS.Signals): void => {
      if (shutdownStarted) {
        return;
      }

      shutdownStarted = true;
      console.info(`${signal} received; closing HTTP server`);

      server.close((error?: Error) => {
        if (error) {
          console.error("HTTP server shutdown failed", error);
          process.exitCode = 1;
          return;
        }

        console.info("HTTP server closed");
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  });
}

void startServer().catch((error: unknown) => {
  console.error("VaultStream startup failed", error);
  process.exitCode = 1;
});