const express = require("express");
const router = express.Router();
const FavoriteService = require("../services/favoriteService");
const { authenticate } = require("../middleware/auth");

router.get("/", authenticate, async (req, res, next) => {
  try {
    const favorites = await FavoriteService.getAll(req.user.id);
    res.json({ data: favorites });
  } catch (err) {
    next(err);
  }
});

router.post("/toggle", authenticate, async (req, res, next) => {
  try {
    const { product_id } = req.body;
    if (
      !product_id ||
      isNaN(parseInt(product_id)) ||
      parseInt(product_id) < 1
    ) {
      return res.status(400).json({ error: "Valid product_id is required" });
    }
    const result = await FavoriteService.toggle(
      req.user.id,
      parseInt(product_id),
    );
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.post("/check", authenticate, async (req, res, next) => {
  try {
    const { product_ids } = req.body;
    const result = await FavoriteService.check(req.user.id, product_ids || []);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
