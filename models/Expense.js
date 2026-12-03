"use strict";
const mongoose = require("mongoose");
const { categories, validDate, today } = require("../utils/expense");
const schema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      validate: (v) => validDate(v) && v <= today(),
    },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, required: true, enum: categories },
    amount: {
      type: Number,
      required: true,
      min: 1,
      max: 99999999999,
      validate: Number.isSafeInteger,
    },
  },
  { timestamps: true, strict: "throw", collection: "expenses" },
);
schema.index({ date: -1, createdAt: -1, _id: -1 });
module.exports = mongoose.models.Expense || mongoose.model("Expense", schema);
