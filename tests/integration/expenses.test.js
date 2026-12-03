"use strict";
// Opt-in live test: unique temporary collection in configured spendlog database.
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const { createApp } = require("../../app");
const { connectDB, disconnectDB, databaseReady } = require("../../config/db");
const Expense = require("../../models/Expense");
const { today } = require("../../utils/expense");
test(
  "live Atlas CRUD, validation and report lifecycle",
  { skip: process.env.SPENDLOG_LIVE_TEST !== "1", timeout: 90000 },
  async () => {
    require("dotenv").config();
    const { mongoUri } = require("../../config/env").readConfig();
    const name = "phase2_test_" + randomUUID().replaceAll("-", "");
    let model;
    try {
      await connectDB(mongoUri);
      assert.equal(
        mongoose.connection.name,
        "spendlog",
        "Live test requires spendlog database",
      );
      model = mongoose.model(name, Expense.schema.clone(), name);
      await model.init();
      const api = request(createApp({ databaseReady, expenseModel: model }));
      const base = {
        date: "2025-12-01",
        description: "Test lunch",
        category: "Food & Drinks",
        amount: 0.1,
      };
      const a = await api.post("/api/expenses").send(base);
      assert.equal(a.status, 201);
      const id = a.body.data.id;
      assert.equal(a.body.data.amount, 0.1);
      assert.equal((await model.findById(id)).amount, 10);
      const b = await api
        .post("/api/expenses")
        .send({ ...base, date: "2025-12-02", amount: 0.2 });
      assert.equal(b.status, 201);
      const bid = b.body.data.id;
      assert.equal((await api.get("/api/expenses")).body.data.length, 2);
      assert.equal(
        (await api.get("/api/expenses/" + id)).body.data.description,
        "Test lunch",
      );
      for (const bad of [
        { ...base, amount: -1 },
        { ...base, date: "9999-01-01" },
        { ...base, category: "bad" },
        { ...base, description: " " },
        { ...base, amount: 1.234 },
        { ...base, extra: 1 },
      ])
        assert.equal((await api.post("/api/expenses").send(bad)).status, 400);
      assert.equal((await api.get("/api/expenses/bad")).status, 400);
      assert.equal(
        (await api.get("/api/expenses/000000000000000000000000")).status,
        404,
      );
      const all = await api.get("/api/reports");
      assert.equal(all.status, 200);
      assert.equal(all.body.data.monthlyTotals[0].total, 0.3);
      assert.equal(all.body.data.categoryTotals[0].total, 0.3);
      assert.equal(all.body.data.dailyTotals.length, 2);
      const range = await api.get(
        "/api/reports?startDate=2025-12-01&endDate=2025-12-01",
      );
      assert.equal(range.status, 200);
      assert.equal(range.body.data.dailyTotals.length, 1);
      assert.equal(range.body.data.dailyTotals[0].total, 0.1);
      assert.equal((await api.get("/api/expenses")).body.data.length, 2);
      assert.equal(
        (await api.get("/api/reports?startDate=2025-12-02&endDate=2025-12-01"))
          .status,
        400,
      );
      const edit = await api
        .patch("/api/expenses/" + id)
        .send({ amount: 1.25, category: "Other" });
      assert.equal(edit.status, 200);
      assert.equal(edit.body.data.amount, 1.25);
      assert.equal(edit.body.data.category, "Other");
      assert.equal(
        (await api.patch("/api/expenses/" + id).send({ amount: 0 })).status,
        400,
      );
      assert.equal(
        (await api.get("/api/reports")).body.data.monthlyTotals[0].total,
        1.45,
      );
      assert.equal((await api.delete("/api/expenses/" + bid)).status, 204);
      assert.equal((await api.delete("/api/expenses/" + bid)).status, 404);
      assert.equal((await api.delete("/api/expenses/" + id)).status, 204);
      assert.deepEqual((await api.get("/api/reports")).body.data, {
        categoryTotals: [],
        dailyTotals: [],
        monthlyTotals: [],
      });
    } finally {
      try {
        if (model) {
          try {
            await model.collection.drop();
          } catch (e) {
            if (e.code !== 26) throw e;
          }
        }
      } finally {
        await disconnectDB();
      }
    }
  },
);
