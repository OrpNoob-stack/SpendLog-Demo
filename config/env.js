"use strict";
function readConfig(env = process.env) {
  const raw = env.PORT || "3000";
  const port = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("PORT must be an integer from 1 to 65535.");
  const mongoUri = (env.MONGO_URI || "").trim();
  if (!/^mongodb(?:\+srv)?:\/\/[^\s]+$/.test(mongoUri))
    throw new Error("Set MONGO_URI to a valid MongoDB connection string.");
  return { port, mongoUri };
}
module.exports = { readConfig };
