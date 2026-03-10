const express = require("express");
const router = express.Router();
const ExportService = require("../services/exportService");
const { authenticate, authorize } = require("../middleware/auth");

// Export products as CSV
router.get(
  "/products",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const csv = await ExportService.exportProducts(req.query);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="products-${Date.now()}.csv"`,
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  },
);

// Export audit logs as CSV
router.get(
  "/audit",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const csv = await ExportService.exportAuditLogs(req.query);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="audit-log-${Date.now()}.csv"`,
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  },
);

// Export shops as CSV
router.get(
  "/shops",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const csv = await ExportService.exportShops();
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="shops-${Date.now()}.csv"`,
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
