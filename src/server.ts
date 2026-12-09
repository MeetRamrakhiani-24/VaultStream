import { createServer } from "node:http";
import app from "./app";

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const server = createServer(app);

server.on("error", (error: Error) => {
  console.error("HTTP server error", error);
  process.exitCode = 1;
});

server.listen(port, () => {
  console.info(`VaultStream listening on http://localhost:${port}`);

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