const express = require("express");
const router = express.Router();
const ChatbotService = require("../services/chatbotService");
const { optionalAuth } = require("../middleware/auth");

router.post("/message", optionalAuth, async (req, res, next) => {
  try {
    const { message } = req.body;
    if (
      !message ||
      typeof message !== "string" ||
      message.trim().length === 0
    ) {
      return res.status(400).json({ error: "Message is required" });
    }
    if (message.length > 500) {
      return res
        .status(400)
        .json({ error: "Message too long (max 500 chars)" });
    }
    const userId = req.user ? req.user.id : null;
    const response = await ChatbotService.processMessage(
      message.trim(),
      userId,
    );
    res.json({ data: response });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
