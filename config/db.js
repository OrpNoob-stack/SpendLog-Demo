"use strict";
const mongoose = require("mongoose");
const { safeDiagnostic } = require("../utils/reliability");
let pingPending = null;
// Reconnects after initial connection are handled by the MongoDB driver.
mongoose.connection.on("disconnected", () =>
  console.warn("MongoDB disconnected. Check network and Atlas IP access."),
);
mongoose.connection.on("reconnected", () =>
  console.log("MongoDB reconnected."),
);
mongoose.connection.on("error", (err) =>
  console.warn("MongoDB connection error:", safeDiagnostic(err)),
);
async function connectDB(uri) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 20000,
    bufferCommands: false,
  });
}
async function disconnectDB() {
  await mongoose.disconnect();
}
async function databaseReady() {
  if (mongoose.connection.readyState !== 1) return false;
  if (!pingPending) {
    pingPending = (async () => {
      try {
        await mongoose.connection.db.admin().ping({ maxTimeMS: 2000 });
        return mongoose.connection.readyState === 1;
      } catch (err) {
        console.warn("Database health check failed:", safeDiagnostic(err));
        return false;
      }
    })().finally(() => {
      pingPending = null;
    });
  }
  return pingPending;
}
module.exports = { connectDB, disconnectDB, databaseReady };
