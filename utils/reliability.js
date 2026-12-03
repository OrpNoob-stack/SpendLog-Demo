"use strict";
const transientNames = new Set([
  "MongoServerSelectionError",
  "MongooseServerSelectionError",
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoTopologyClosedError",
  "MongoNotConnectedError",
  "MongoPoolClearedError",
  "MongoOperationTimeoutError",
]);
const transientCodes = new Set([
  6, 7, 89, 91, 189, 262, 9001, 10107, 11600, 11602, 13435, 13436,
]);
function isTemporary(err) {
  return (
    transientNames.has(err?.name) ||
    transientCodes.has(err?.code) ||
    err?.code === "ETIMEDOUT" ||
    err?.code === "ECONNRESET" ||
    err?.code === "EAI_AGAIN"
  );
}
function safeDiagnostic(err) {
  const name =
    typeof err?.name === "string" && /^[A-Za-z]+Error$/.test(err.name)
      ? err.name
      : "Error";
  const code = Number.isInteger(err?.code) ? ` code=${err.code}` : "";
  return name + code;
}
async function connectWithRetry(
  connect,
  {
    attempts = 3,
    delay = (ms) => new Promise((r) => setTimeout(r, ms)),
    onRetry = () => {},
  } = {},
) {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await connect();
    } catch (err) {
      if (i === attempts || !isTemporary(err)) throw err;
      onRetry(err, i);
      await delay(i * 1500);
    }
  }
}
module.exports = { isTemporary, safeDiagnostic, connectWithRetry };
