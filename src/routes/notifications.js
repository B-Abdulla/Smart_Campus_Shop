const express = require("express");
const router = express.Router();
const NotificationService = require("../services/notificationService");
const { authenticate } = require("../middleware/auth");

router.get("/", authenticate, async (req, res, next) => {
  try {
    const result = await NotificationService.getAll(req.user.id, req.query);
    res.json({
      data: result.notifications,
      unreadCount: result.unread || 0,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/read", authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) {
      return res.status(400).json({ error: "Invalid notification ID" });
    }
    await NotificationService.markRead(id, req.user.id);
    res.json({ message: "Marked as read" });
  } catch (err) {
    next(err);
  }
});

router.patch("/read-all", authenticate, async (req, res, next) => {
  try {
    await NotificationService.markAllRead(req.user.id);
    res.json({ message: "All notifications marked as read" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
