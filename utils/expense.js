"use strict";
const categories = Object.freeze([
  "Food & Drinks",
  "Transportation",
  "Education",
  "Shopping",
  "Bills & Utilities",
  "Health",
  "Entertainment",
  "Other",
]);
class InputError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.code = "VALIDATION_ERROR";
  }
}
function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
function validDate(s) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    s.slice(0, 4) !== "0000" &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
function cents(v) {
  if (typeof v !== "number" && typeof v !== "string")
    throw new InputError("Amount must be numeric.");
  const s = String(v);
  if (!/^\d+(\.\d{1,2})?$/.test(s))
    throw new InputError("Amount must have at most two decimal places.");
  const [a, b = ""] = s.split(".");
  const n = Number(a) * 100 + Number(b.padEnd(2, "0"));
  if (!Number.isSafeInteger(n) || n <= 0 || n > 99999999999)
    throw new InputError("Amount must be between 0.01 and 999999999.99 pesos.");
  return n;
}
function validate(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new InputError("Expected an expense object.");
  const keys = Object.keys(body);
  const allowed = ["date", "description", "category", "amount"];
  if (
    !keys.length ||
    keys.some((k) => !allowed.includes(k)) ||
    (!partial && allowed.some((k) => !Object.hasOwn(body, k)))
  )
    throw new InputError("Provide valid expense fields only.");
  const out = {};
  for (const k of keys) {
    const v = body[k];
    if (k === "date") {
      if (!validDate(v) || v > today())
        throw new InputError("Choose a valid expense date, not in the future.");
      out.date = v;
    } else if (k === "description") {
      if (typeof v !== "string" || !v.trim() || v.trim().length > 200)
        throw new InputError("Description must contain 1–200 characters.");
      out.description = v.trim();
    } else if (k === "category") {
      if (!categories.includes(v))
        throw new InputError("Choose a valid category.");
      out.category = v;
    } else out.amount = cents(v);
  }
  return out;
}
function range(query) {
  const { startDate, endDate } = query;
  for (const v of [startDate, endDate])
    if (v !== undefined && v !== "" && !validDate(v))
      throw new InputError("Invalid report date.");
  if (startDate && endDate && startDate > endDate)
    throw new InputError("Start date cannot be later than end date.");
  return { startDate: startDate || null, endDate: endDate || null };
}
function reports(rows, { startDate = null, endDate = null } = {}) {
  const maps = [new Map(), new Map(), new Map()];
  for (const r of rows) {
    if ((startDate && r.date < startDate) || (endDate && r.date > endDate))
      continue;
    [r.category, r.date, r.date.slice(0, 7)].forEach((k, i) => {
      const sum = (maps[i].get(k) || 0) + r.amount;
      if (!Number.isSafeInteger(sum)) throw new Error("Report total overflow");
      maps[i].set(k, sum);
    });
  }
  const group = (i, key) =>
    [...maps[i]]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => ({ [key]: k, total: v / 100 }));
  return {
    categoryTotals: group(0, "category"),
    dailyTotals: group(1, "date"),
    monthlyTotals: group(2, "month"),
  };
}
function serialize(r) {
  return {
    id: String(r._id),
    date: r.date,
    description: r.description,
    category: r.category,
    amount: r.amount / 100,
  };
}
module.exports = {
  categories,
  InputError,
  today,
  validDate,
  cents,
  validate,
  range,
  reports,
  serialize,
};
