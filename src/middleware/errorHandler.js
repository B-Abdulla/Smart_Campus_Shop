const config = require("../config");

function errorHandler(err, req, res, next) {
  // Log full error server-side
  console.error(`[ERROR] ${req.method} ${req.path}:`, err);

  // Known client errors
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Payload too large" });
  }

  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ error: "Duplicate entry detected" });
  }

  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({ error: "Referenced entity not found" });
  }

  // Database connection errors
  if (err.code === "ECONNREFUSED" || err.code === "PROTOCOL_CONNECTION_LOST") {
    return res.status(503).json({ error: "Service temporarily unavailable" });
  }

  const status = err.statusCode || err.status || 500;

  // Never expose internal error details in production
  const message =
    status < 500
      ? err.message
      : config.isProduction
        ? "Internal server error"
        : err.message;

  res.status(status).json({
    error: message || "Internal server error",
    ...(!config.isProduction && { stack: err.stack }),
  });
}

function notFound(req, res) {
  res.status(404).json({ error: "Resource not found" });
}

module.exports = { errorHandler, notFound };
