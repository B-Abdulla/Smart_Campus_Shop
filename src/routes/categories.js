const express = require("express");
const router = express.Router();
const CategoryService = require("../services/categoryService");
const { authenticate, authorize } = require("../middleware/auth");

// Get all categories (optionally filtered by shop_id)
router.get("/", async (req, res, next) => {
  try {
    const categories = await CategoryService.getAll(req.query);
    res.json({ data: categories });
  } catch (err) {
    next(err);
  }
});

// Get single category
router.get("/:id", async (req, res, next) => {
  try {
    const category = await CategoryService.getById(parseInt(req.params.id));
    res.json({ data: category });
  } catch (err) {
    next(err);
  }
});

// Create category (admin)
router.post("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { name, shop_id } = req.body;
    if (!name || !shop_id) {
      return res.status(400).json({ error: "Name and shop_id are required" });
    }
    const category = await CategoryService.create(req.body, req.user.id);
    res.status(201).json({ data: category });
  } catch (err) {
    next(err);
  }
});

// Update category (admin)
router.patch(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const category = await CategoryService.update(
        parseInt(req.params.id),
        req.body,
        req.user.id,
      );
      res.json({ data: category });
    } catch (err) {
      next(err);
    }
  },
);

// Delete category (admin)
router.delete(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const category = await CategoryService.delete(
        parseInt(req.params.id),
        req.user.id,
      );
      res.json({ data: { message: "Category deleted", category } });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
