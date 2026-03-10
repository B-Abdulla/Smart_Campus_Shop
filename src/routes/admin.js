const express = require("express");
const router = express.Router();
const AuditService = require("../services/auditService");
const DashboardService = require("../services/dashboardService");
const { authenticate, authorize } = require("../middleware/auth");

router.get(
  "/audit",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const logs = await AuditService.getAll(req.query);
      res.json({ data: logs });
    } catch (err) {
      next(err);
    }
  },
);

router.get("/dashboard", authenticate, async (req, res, next) => {
  try {
    const stats = await DashboardService.getStats();
    res.json({ data: stats });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
