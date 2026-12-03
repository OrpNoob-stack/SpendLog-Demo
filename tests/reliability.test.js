const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isTemporary,
  safeDiagnostic,
  connectWithRetry,
} = require("../utils/reliability");
test("temporary connection failures are retried and can recover", async () => {
  let n = 0;
  const delays = [];
  const result = await connectWithRetry(
    async () => {
      if (++n < 3)
        throw Object.assign(new Error("secret"), { name: "MongoNetworkError" });
      return "ok";
    },
    { delay: async (ms) => delays.push(ms) },
  );
  assert.equal(result, "ok");
  assert.equal(n, 3);
  assert.deepEqual(delays, [1500, 3000]);
});
test("authentication failures are not retried", async () => {
  let n = 0;
  await assert.rejects(
    connectWithRetry(
      async () => {
        n++;
        throw Object.assign(new Error("authentication failed"), {
          name: "MongoServerError",
          code: 18,
        });
      },
      { delay: async () => {} },
    ),
  );
  assert.equal(n, 1);
});
test("connection retries are bounded", async () => {
  let n = 0;
  await assert.rejects(
    connectWithRetry(
      async () => {
        n++;
        throw Object.assign(new Error(), {
          name: "MongooseServerSelectionError",
        });
      },
      { delay: async () => {} },
    ),
  );
  assert.equal(n, 3);
});
test("temporary failure classification and sanitized diagnostics", () => {
  assert.equal(isTemporary({ code: 91 }), true);
  assert.equal(isTemporary({ code: 18 }), false);
  assert.equal(
    safeDiagnostic({
      name: "MongoServerError",
      code: 18,
      message: "mongodb+srv://secret",
    }),
    "MongoServerError code=18",
  );
  assert.equal(safeDiagnostic({ name: "secret://password" }), "Error");
});
