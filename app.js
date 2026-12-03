"use strict";
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const path = require("node:path");
const errorHandler = require("./middleware/errorHandler");
function createApp({
  databaseReady,
  expenseModel = require("./models/Expense"),
}) {
  const app = express();
  app.disable("x-powered-by");
  // Set only when the hosting proxy topology has been verified.
  const hops = process.env.TRUST_PROXY_HOPS;
  if (hops !== undefined && hops !== "") {
    if (!/^[1-9]$/.test(hops)) throw new Error("TRUST_PROXY_HOPS must be 1–9.");
    app.set("trust proxy", Number(hops));
  }
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 120,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: { code: "RATE_LIMIT", message: "Too many requests." } },
    }),
  );
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      ["POST", "PATCH", "DELETE"].includes(req.method) &&
      req.get("Sec-Fetch-Site") === "cross-site"
    )
      return res
        .status(403)
        .json({
          error: {
            code: "CROSS_SITE_REQUEST",
            message: "Cross-site changes are not allowed.",
          },
        });
    next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.get("/api/health", async (req, res, next) => {
    try {
      const ready = await databaseReady();
      res
        .set("Cache-Control", "no-store")
        .status(ready ? 200 : 503)
        .json({
          status: ready ? "ok" : "unavailable",
          database: ready ? "connected" : "unavailable",
        });
    } catch (err) {
      next(err);
    }
  });
  app.use(["/api/expenses", "/api/reports"], async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    try {
      if (!(await databaseReady()))
        return res
          .status(503)
          .json({
            error: {
              code: "DATABASE_UNAVAILABLE",
              message: "Database temporarily unavailable.",
            },
          });
      next();
    } catch (err) {
      next(err);
    }
  });
  app.use("/api/expenses", require("./routes/expenseRoutes")(expenseModel));
  app.use("/api/reports", require("./routes/reportRoutes")(expenseModel));
  app.use("/api", (req, res) =>
    res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "API route not found." } }),
  );
  app.use(express.static(path.join(__dirname, "public")));
  app.use((req, res) => res.status(404).type("text").send("Not found."));
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
