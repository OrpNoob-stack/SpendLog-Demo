"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validate,
  cents,
  range,
  reports,
  validDate,
  today,
  serialize,
} = require("../utils/expense");
const base = {
  date: "2025-12-01",
  description: " Lunch ",
  category: "Food & Drinks",
  amount: 85.01,
};
test("valid create trims and stores centavos", () =>
  assert.deepEqual(validate(base), {
    ...base,
    description: "Lunch",
    amount: 8501,
  }));
test("invalid amounts", () => {
  for (const v of [
    0,
    -1,
    1.234,
    NaN,
    Infinity,
    true,
    null,
    {},
    "1e2",
    "",
    1000000000,
  ])
    assert.throws(() => cents(v));
});
test("exact money", () => {
  assert.equal(cents(0.1), 10);
  assert.equal(cents("0.29"), 29);
  assert.equal(cents(999999999.99), 99999999999);
});
test("calendar validation", () => {
  assert.equal(validDate("2024-02-29"), true);
  for (const v of ["2025-02-29", "2025-04-31", "2025-2-01", "0000-01-01", null])
    assert.equal(validDate(v), false);
  assert.throws(() => validate({ ...base, date: "9999-01-01" }));
  assert.doesNotThrow(() => validate({ ...base, date: today() }));
});
test("reject missing, blank, unknown, injection and category", () => {
  for (const b of [
    {},
    [],
    { ...base, description: " " },
    { ...base, category: "bad" },
    { ...base, amount: { $gt: 0 } },
    { ...base, _id: "x" },
    { date: base.date },
  ])
    assert.throws(() => validate(b));
});
test("partial update only", () => {
  assert.deepEqual(validate({ amount: 1.23 }, true), { amount: 123 });
  assert.throws(() => validate({}, true));
  assert.throws(() => validate({ $set: { amount: 1 } }, true));
});
const rows = [
  { date: "2025-12-01", category: "Other", amount: 10 },
  { date: "2025-12-02", category: "Other", amount: 20 },
  { date: "2026-12-01", category: "Education", amount: 40 },
];
test("reports exact totals and year separation", () =>
  assert.deepEqual(reports(rows), {
    categoryTotals: [
      { category: "Education", total: 0.4 },
      { category: "Other", total: 0.3 },
    ],
    dailyTotals: [
      { date: "2025-12-01", total: 0.1 },
      { date: "2025-12-02", total: 0.2 },
      { date: "2026-12-01", total: 0.4 },
    ],
    monthlyTotals: [
      { month: "2025-12", total: 0.3 },
      { month: "2026-12", total: 0.4 },
    ],
  }));
test("inclusive and open range", () => {
  assert.equal(
    reports(rows, range({ startDate: "2025-12-01", endDate: "2025-12-02" }))
      .monthlyTotals[0].total,
    0.3,
  );
  assert.equal(
    reports(rows, range({ startDate: "2025-12-02", endDate: "2025-12-02" }))
      .dailyTotals.length,
    1,
  );
  assert.equal(
    reports(rows, range({ startDate: "2025-12-02" })).dailyTotals.length,
    2,
  );
  assert.equal(
    reports(rows, range({ endDate: "2025-12-02" })).dailyTotals.length,
    2,
  );
});
test("empty and invalid range", () => {
  assert.deepEqual(reports([], range({})), {
    categoryTotals: [],
    dailyTotals: [],
    monthlyTotals: [],
  });
  assert.throws(() =>
    range({ startDate: "2026-01-01", endDate: "2025-01-01" }),
  );
  assert.throws(() => range({ startDate: ["2025-01-01"] }));
});
test("public response uses pesos", () =>
  assert.equal(serialize({ _id: "x", ...base, amount: 8501 }).amount, 85.01));
