const express = require("express");
const router = express.Router();
const ProfileService = require("../services/profileService");
const { authenticate } = require("../middleware/auth");

// Get own profile
router.get("/", authenticate, async (req, res, next) => {
  try {
    const profile = await ProfileService.getProfile(req.user.id);
    res.json({ data: profile });
  } catch (err) {
    next(err);
  }
});

// Update profile
router.patch("/", authenticate, async (req, res, next) => {
  try {
    const profile = await ProfileService.updateProfile(req.user.id, req.body);
    res.json({ data: profile });
  } catch (err) {
    next(err);
  }
});

// Change password
router.post("/change-password", authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ error: "Current and new password are required" });
    }
    if (newPassword.length < 8) {
      return res
        .status(400)
        .json({ error: "New password must be at least 8 characters" });
    }
    const result = await ProfileService.changePassword(
      req.user.id,
      currentPassword,
      newPassword,
    );
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Get own activity history
router.get("/activity", authenticate, async (req, res, next) => {
  try {
    const activity = await ProfileService.getActivity(
      req.user.id,
      parseInt(req.query.limit) || 20,
    );
    res.json({ data: activity });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
