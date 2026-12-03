"use strict";
const express = require("express");
const { range, reports } = require("../utils/expense");
module.exports = function (model) {
  const router = express.Router();
  router.get("/", async (req, res, next) => {
    try {
      const bounds = range(req.query);
      const filter = {};
      if (bounds.startDate || bounds.endDate) {
        filter.date = {};
        if (bounds.startDate) filter.date.$gte = bounds.startDate;
        if (bounds.endDate) filter.date.$lte = bounds.endDate;
      }
      const rows = await model
        .find(filter)
        .select("date category amount -_id")
        .lean();
      res.json({ data: reports(rows, bounds), range: bounds });
    } catch (err) {
      next(err);
    }
  });
  return router;
};
