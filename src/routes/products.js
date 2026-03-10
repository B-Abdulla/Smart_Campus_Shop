const express = require("express");
const router = express.Router();
const ProductService = require("../services/productService");
const { authenticate, authorize, optionalAuth } = require("../middleware/auth");

router.get("/", async (req, res, next) => {
  try {
    const result = await ProductService.getAll(req.query);
    const page = Math.floor(result.offset / result.limit) + 1;
    const totalPages = Math.ceil(result.total / result.limit);
    res.json({
      data: result.products,
      pagination: {
        page,
        totalPages,
        total: result.total,
        limit: result.limit,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/search", async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.json({ data: [] });
    }
    const results = await ProductService.search(q);
    res.json({ data: results });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) {
      return res.status(400).json({ error: "Invalid product ID" });
    }
    const product = await ProductService.getById(id);
    res.json({ data: product });
  } catch (err) {
    next(err);
  }
});

router.get("/:id/price-history", async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) {
      return res.status(400).json({ error: "Invalid product ID" });
    }
    const history = await ProductService.getPriceHistory(id);
    res.json({ data: history });
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { name, price } = req.body;
    if (!name || !price) {
      return res.status(400).json({ error: "Name and price are required" });
    }
    const product = await ProductService.create(
      req.body,
      req.user.id,
      req.user.shop_id,
    );
    req.app.get("io").emit("product:created", product);
    res.status(201).json({ data: product });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const product = await ProductService.update(
        parseInt(req.params.id),
        req.body,
        req.user.id,
        req.user.shop_id,
      );
      const io = req.app.get("io");

      if (req.body.price !== undefined) {
        io.emit("product:priceChanged", {
          productId: product.id,
          name: product.name,
          price: product.price,
          previous_price: product.previous_price,
        });
      }
      if (req.body.stock !== undefined) {
        io.emit("product:stockChanged", {
          productId: product.id,
          name: product.name,
          stock: product.stock,
          availability_status: product.availability_status,
        });
      }
      io.emit("product:updated", product);

      res.json({ data: product });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const product = await ProductService.delete(
        parseInt(req.params.id),
        req.user.id,
        req.user.shop_id,
      );
      req.app.get("io").emit("product:deleted", {
        productId: product.id,
        shopId: product.shop_id,
      });
      res.json({ data: { message: "Product deleted", product } });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/bulk-stock",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const { updates } = req.body;
      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(400).json({ error: "Updates array is required" });
      }
      if (updates.length > 50) {
        return res
          .status(400)
          .json({ error: "Maximum 50 items per bulk update" });
      }
      for (const u of updates) {
        if (
          !u.id ||
          isNaN(parseInt(u.id)) ||
          u.stock === undefined ||
          isNaN(parseInt(u.stock)) ||
          parseInt(u.stock) < 0
        ) {
          return res.status(400).json({
            error: "Each update must have a valid id and non-negative stock",
          });
        }
      }
      const results = await ProductService.bulkUpdateStock(
        updates,
        req.user.id,
        req.user.shop_id,
      );
      req.app.get("io").emit("product:bulkStockUpdate", results);
      res.json({ data: results });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
