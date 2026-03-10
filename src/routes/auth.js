const express = require("express");
const router = express.Router();
const AuthService = require("../services/authService");
const { authenticate } = require("../middleware/auth");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }
    const result = await AuthService.login(
      email.toLowerCase().trim(),
      password,
    );
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.post("/signup", async (req, res, next) => {
  try {
    const { full_name, email, password } = req.body;
    if (!full_name || !email || !password) {
      return res
        .status(400)
        .json({ error: "Full name, email, and password are required" });
    }
    if (full_name.trim().length < 2 || full_name.trim().length > 100) {
      return res
        .status(400)
        .json({ error: "Full name must be 2-100 characters" });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      return res
        .status(400)
        .json({
          error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
        });
    }
    if (!/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return res
        .status(400)
        .json({
          error:
            "Password must contain at least one uppercase letter and one number",
        });
    }
    const result = await AuthService.signup(
      full_name.trim(),
      email.toLowerCase().trim(),
      password,
    );
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.post("/google", async (req, res, next) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: "Google credential is required" });
    }
    const result = await AuthService.googleAuth(credential);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.get("/google-client-id", (req, res) => {
  const config = require("../config");
  res.json({ clientId: config.google.clientId });
});

router.post("/refresh", async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: "Refresh token is required" });
    }
    const tokens = await AuthService.refresh(refreshToken);
    res.json({ data: tokens });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", authenticate, async (req, res, next) => {
  try {
    await AuthService.logout(req.user.id, req.body.refreshToken);
    res.json({ message: "Logged out successfully" });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const profile = await AuthService.getProfile(req.user.id);
    res.json({ data: profile });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
