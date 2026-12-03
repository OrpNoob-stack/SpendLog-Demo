const test = require("node:test");
const assert = require("node:assert/strict");
const { readConfig } = require("../config/env");
test("valid local configuration", () =>
  assert.deepEqual(
    readConfig({
      PORT: "3000",
      MONGO_URI: "mongodb://127.0.0.1:27017/spendlog",
    }),
    { port: 3000, mongoUri: "mongodb://127.0.0.1:27017/spendlog" },
  ));
test("default port and Atlas scheme", () =>
  assert.equal(
    readConfig({ MONGO_URI: "mongodb+srv://example.test/spendlog" }).port,
    3000,
  ));
test("invalid ports rejected", () => {
  for (const PORT of ["0", "65536", "abc", "3.5", "1e3"])
    assert.throws(
      () => readConfig({ PORT, MONGO_URI: "mongodb://localhost/db" }),
      /PORT/,
    );
});
test("missing or invalid URI rejected", () => {
  for (const MONGO_URI of [
    undefined,
    "",
    "http://example.test",
    "mongodb://",
    "mongodb://bad host",
  ])
    assert.throws(() => readConfig({ MONGO_URI }), /MONGO_URI/);
});
