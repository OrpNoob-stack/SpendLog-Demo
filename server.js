"use strict";
require("dotenv").config();
const { readConfig } = require("./config/env");
const { connectDB, disconnectDB, databaseReady } = require("./config/db");
const { createApp } = require("./app");
const { connectWithRetry, safeDiagnostic } = require("./utils/reliability");
async function main() {
  const { port, mongoUri } = readConfig();
  await connectWithRetry(
    async () => {
      try {
        await connectDB(mongoUri);
      } catch (err) {
        await disconnectDB().catch(() => {});
        throw err;
      }
    },
    {
      onRetry: (err, i) =>
        console.warn(
          `Database connection attempt ${i} failed (${safeDiagnostic(err)}). Retrying…`,
        ),
    },
  );
  const app = createApp({ databaseReady });
  const server = app.listen(port, "0.0.0.0", () =>
    console.log(`SpendLog listening on port ${port}; MongoDB connected.`),
  );
  server.on("error", async () => {
    console.error("Server could not listen on configured port.");
    await disconnectDB().catch(() => {});
    process.exit(1);
  });
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    const timer = setTimeout(() => process.exit(1), 10000);
    timer.unref();
    server.close(async (err) => {
      try {
        await disconnectDB();
        process.exitCode = err ? 1 : 0;
      } catch {
        process.exitCode = 1;
      } finally {
        clearTimeout(timer);
      }
    });
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
main().catch(async (err) => {
  console.error(
    "Startup failed. Check PORT, MONGO_URI and database access.",
    safeDiagnostic(err),
  );
  await disconnectDB().catch(() => {});
  process.exitCode = 1;
});
