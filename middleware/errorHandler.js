"use strict";
const { isTemporary, safeDiagnostic } = require("../utils/reliability");
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === "entity.parse.failed")
    return res
      .status(400)
      .json({ error: { code: "INVALID_JSON", message: "Invalid JSON body." } });
  if (err.type === "entity.too.large")
    return res
      .status(413)
      .json({
        error: {
          code: "BODY_TOO_LARGE",
          message: "Request body is too large.",
        },
      });
  if (err.code === "VALIDATION_ERROR" && err.status === 400)
    return res
      .status(400)
      .json({ error: { code: err.code, message: err.message } });
  if (err.name === "ValidationError" || err.name === "CastError")
    return res
      .status(400)
      .json({
        error: { code: "VALIDATION_ERROR", message: "Invalid expense data." },
      });
  if (isTemporary(err))
    return res
      .status(503)
      .json({
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Database temporarily unavailable.",
        },
      });
  console.error("Unhandled request error:", safeDiagnostic(err));
  return res
    .status(500)
    .json({
      error: { code: "INTERNAL_ERROR", message: "Unexpected server error." },
    });
}
module.exports = errorHandler;
