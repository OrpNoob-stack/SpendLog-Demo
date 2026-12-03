"use strict";
const express = require("express");
const { validate, serialize, InputError } = require("../utils/expense");
const wrap = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res))
    .catch(next);
function expenseRoutes(model) {
  const router = express.Router();
  const missing = (res) =>
    res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "Expense not found." } });
  router.param("id", (req, res, next, id) =>
    /^[a-fA-F0-9]{24}$/.test(id)
      ? next()
      : next(new InputError("Invalid expense ID.")),
  );
  router.get(
    "/",
    wrap(async (req, res) =>
      res.json({
        data: (
          await model.find({}).sort({ date: -1, createdAt: -1, _id: -1 }).lean()
        ).map(serialize),
      }),
    ),
  );
  router.post(
    "/",
    wrap(async (req, res) => {
      const row = await model.create(validate(req.body));
      res.status(201).json({ data: serialize(row) });
    }),
  );
  router.get(
    "/:id",
    wrap(async (req, res) => {
      const row = await model.findById(req.params.id).lean();
      return row ? res.json({ data: serialize(row) }) : missing(res);
    }),
  );
  router.patch(
    "/:id",
    wrap(async (req, res) => {
      const row = await model
        .findByIdAndUpdate(
          req.params.id,
          { $set: validate(req.body, true) },
          { new: true, runValidators: true },
        )
        .lean();
      return row ? res.json({ data: serialize(row) }) : missing(res);
    }),
  );
  router.delete(
    "/:id",
    wrap(async (req, res) => {
      const row = await model.findByIdAndDelete(req.params.id);
      return row ? res.status(204).end() : missing(res);
    }),
  );
  return router;
}
module.exports = expenseRoutes;
