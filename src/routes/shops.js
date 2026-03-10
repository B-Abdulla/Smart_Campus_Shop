const express = require("express");
const router = express.Router();
const ShopService = require("../services/shopService");
const { authenticate, authorize, optionalAuth } = require("../middleware/auth");

router.get("/", async (req, res, next) => {
  try {
    const shops = await ShopService.getAll();
    res.json({ data: shops });
  } catch (err) {
    next(err);
  }
});

router.get("/:idOrSlug", async (req, res, next) => {
  try {
    const param = req.params.idOrSlug;
    const shop = isNaN(param)
      ? await ShopService.getBySlug(param)
      : await ShopService.getById(parseInt(param));
    res.json({ data: shop });
  } catch (err) {
    next(err);
  }
});

router.get("/:id/categories", async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) {
      return res.status(400).json({ error: "Invalid shop ID" });
    }
    const categories = await ShopService.getCategories(id);
    res.json({ data: categories });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/:id/toggle",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id < 1) {
        return res.status(400).json({ error: "Invalid shop ID" });
      }
      const shop = await ShopService.toggleStatus(
        id,
        req.user.id,
        req.user.shop_id,
      );
      // Socket event emitted from server.js
      req.app.get("io").emit("shop:statusChanged", {
        shopId: shop.id,
        is_open: shop.is_open,
        name: shop.name,
      });
      res.json({ data: shop });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id) || id < 1) {
        return res.status(400).json({ error: "Invalid shop ID" });
      }
      const shop = await ShopService.update(
        id,
        req.body,
        req.user.id,
        req.user.shop_id,
      );
      req.app.get("io").emit("shop:updated", shop);
      res.json({ data: shop });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
