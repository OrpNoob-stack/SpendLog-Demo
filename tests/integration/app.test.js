const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../../app");
test("healthy API", async () => {
  const r = await request(createApp({ databaseReady: async () => true })).get(
    "/api/health",
  );
  assert.equal(r.status, 200);
  assert.equal(r.body.database, "connected");
});
test("unavailable API", async () => {
  const r = await request(createApp({ databaseReady: async () => false })).get(
    "/api/health",
  );
  assert.equal(r.status, 503);
});
test("single page served", async () => {
  const r = await request(createApp({ databaseReady: async () => true })).get(
    "/",
  );
  assert.equal(r.status, 200);
  assert.match(r.text, /<title>SpendLog<\/title>/);
});
test("unknown API controlled response", async () => {
  const r = await request(createApp({ databaseReady: async () => true })).get(
    "/api/unknown",
  );
  assert.equal(r.status, 404);
  assert.equal(r.body.error.code, "NOT_FOUND");
});
test("cross-site mutations blocked", async () => {
  const app = createApp({ databaseReady: async () => true });
  for (const method of ["post", "patch", "delete"]) {
    const r = await request(app)
      [method](
        "/api/expenses" +
          (method === "post" ? "" : "/000000000000000000000000"),
      )
      .set("Sec-Fetch-Site", "cross-site")
      .send({});
    assert.equal(r.status, 403);
  }
});
test("unavailable expense and report routes return controlled 503", async () => {
  const app = createApp({ databaseReady: async () => false });
  for (const endpoint of ["/api/expenses", "/api/reports"]) {
    const r = await request(app).get(endpoint);
    assert.equal(r.status, 503);
    assert.equal(r.body.error.code, "DATABASE_UNAVAILABLE");
    assert.equal(r.headers["cache-control"], "no-store");
  }
});
