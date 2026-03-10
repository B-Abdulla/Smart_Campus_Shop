const express = require("express");
const router = express.Router();
const PriceCompareService = require("../services/priceCompareService");

// Search for a product across shops for price comparison
router.get("/search", async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.json({ data: [] });
    }
    const results = await PriceCompareService.compare(q);
    res.json({ data: results });
  } catch (err) {
    next(err);
  }
});

// Get cross-shop price overview (products in multiple shops)
router.get("/overview", async (req, res, next) => {
  try {
    const overview = await PriceCompareService.crossShopOverview();
    res.json({ data: overview });
  } catch (err) {
    next(err);
  }
});

// Compare specific products side by side
router.post("/side-by-side", async (req, res, next) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length < 2) {
      return res.status(400).json({ error: "At least 2 product IDs required" });
    }
    if (ids.length > 6) {
      return res.status(400).json({ error: "Maximum 6 products to compare" });
    }
    const results = await PriceCompareService.compareSideBySide(
      ids.map((id) => parseInt(id)),
    );
    res.json({ data: results });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
