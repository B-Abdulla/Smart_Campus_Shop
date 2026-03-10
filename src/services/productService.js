const pool = require("../database/connection");

class ProductService {
  static ensureAdminScope(adminShopId) {
    const parsedShopId = Number(adminShopId);
    if (!parsedShopId) {
      throw Object.assign(
        new Error("Admin account is not assigned to a shop"),
        {
          statusCode: 403,
        },
      );
    }
    return parsedShopId;
  }

  static async assertProductInAdminShop(productId, adminShopId) {
    const [rows] = await pool.query(
      "SELECT shop_id FROM products WHERE id = ?",
      [productId],
    );
    if (rows.length === 0) {
      throw Object.assign(new Error("Product not found"), { statusCode: 404 });
    }
    if (rows[0].shop_id !== adminShopId) {
      throw Object.assign(
        new Error("You can only manage products from your own shop"),
        {
          statusCode: 403,
        },
      );
    }
  }

  static async ensureCategoryBelongsToShop(categoryId, shopId) {
    if (categoryId === undefined || categoryId === null) return;
    const [rows] = await pool.query(
      "SELECT id FROM categories WHERE id = ? AND shop_id = ?",
      [categoryId, shopId],
    );
    if (rows.length === 0) {
      throw Object.assign(new Error("Category does not belong to your shop"), {
        statusCode: 400,
      });
    }
  }

  static async ensureUniqueNameAndImage({
    name,
    imageUrl,
    shopId,
    excludeProductId = null,
  }) {
    if (name) {
      let nameQuery =
        "SELECT id FROM products WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND shop_id = ?";
      const nameParams = [name, shopId];
      if (excludeProductId) {
        nameQuery += " AND id <> ?";
        nameParams.push(excludeProductId);
      }
      const [nameRows] = await pool.query(nameQuery, nameParams);
      if (nameRows.length) {
        throw Object.assign(
          new Error("A product with this name already exists in your shop"),
          {
            statusCode: 409,
          },
        );
      }
    }

    if (imageUrl) {
      let imageQuery =
        "SELECT id FROM products WHERE TRIM(image_url) = TRIM(?)";
      const imageParams = [imageUrl];
      if (excludeProductId) {
        imageQuery += " AND id <> ?";
        imageParams.push(excludeProductId);
      }
      const [imageRows] = await pool.query(imageQuery, imageParams);
      if (imageRows.length) {
        throw Object.assign(
          new Error("This image URL is already used by another product"),
          {
            statusCode: 409,
          },
        );
      }
    }
  }

  static async getAll(filters = {}) {
    let query = `
      SELECT p.*, s.name as shop_name, s.slug as shop_slug, s.is_open as shop_is_open,
             c.name as category_name, c.slug as category_slug
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.shop_id) {
      query += " AND p.shop_id = ?";
      params.push(filters.shop_id);
    }
    if (filters.category_id) {
      query += " AND p.category_id = ?";
      params.push(filters.category_id);
    }
    if (filters.status || filters.availability_status) {
      query += " AND p.availability_status = ?";
      params.push(filters.status || filters.availability_status);
    }
    if (filters.featured) {
      query += " AND p.is_featured = 1";
    }
    if (filters.trending) {
      query += " AND p.is_trending = 1";
    }
    if (filters.search) {
      query += " AND (p.name LIKE ? OR p.description LIKE ?)";
      const term = `%${filters.search}%`;
      params.push(term, term);
    }
    if (filters.min_price) {
      query += " AND p.price >= ?";
      params.push(filters.min_price);
    }
    if (filters.max_price) {
      query += " AND p.price <= ?";
      params.push(filters.max_price);
    }

    // Sorting
    const sortMap = {
      price_asc: "p.price ASC",
      price_desc: "p.price DESC",
      name_asc: "p.name ASC",
      name_desc: "p.name DESC",
      newest: "p.created_at DESC",
      stock_low: "p.stock ASC",
      trending: "p.is_trending DESC, p.view_count DESC",
    };
    const sort = sortMap[filters.sort] || "p.sort_order ASC, p.name ASC";
    query += ` ORDER BY ${sort}`;

    // Pagination
    const limit = Math.min(parseInt(filters.limit) || 50, 200);
    const page = parseInt(filters.page) || 1;
    const offset =
      filters.offset !== undefined
        ? parseInt(filters.offset)
        : (page - 1) * limit;
    query += " LIMIT ? OFFSET ?";
    params.push(limit, offset);

    const [products] = await pool.query(query, params);

    // Get total count for pagination
    let countQuery = "SELECT COUNT(*) as total FROM products p WHERE 1=1";
    const countParams = [];
    if (filters.shop_id) {
      countQuery += " AND p.shop_id = ?";
      countParams.push(filters.shop_id);
    }
    if (filters.category_id) {
      countQuery += " AND p.category_id = ?";
      countParams.push(filters.category_id);
    }
    if (filters.status || filters.availability_status) {
      countQuery += " AND p.availability_status = ?";
      countParams.push(filters.status || filters.availability_status);
    }
    if (filters.featured) {
      countQuery += " AND p.is_featured = 1";
    }
    if (filters.trending) {
      countQuery += " AND p.is_trending = 1";
    }
    if (filters.search) {
      countQuery += " AND (p.name LIKE ? OR p.description LIKE ?)";
      const term = `%${filters.search}%`;
      countParams.push(term, term);
    }
    if (filters.min_price) {
      countQuery += " AND p.price >= ?";
      countParams.push(filters.min_price);
    }
    if (filters.max_price) {
      countQuery += " AND p.price <= ?";
      countParams.push(filters.max_price);
    }

    const [countResult] = await pool.query(countQuery, countParams);

    return { products, total: countResult[0].total, limit, offset };
  }

  static async getById(id) {
    const [products] = await pool.query(
      `
      SELECT p.*, s.name as shop_name, s.slug as shop_slug, s.is_open as shop_is_open,
             c.name as category_name
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `,
      [id],
    );

    if (products.length === 0) {
      throw Object.assign(new Error("Product not found"), { statusCode: 404 });
    }

    // Increment view count
    await pool.query(
      "UPDATE products SET view_count = view_count + 1 WHERE id = ?",
      [id],
    );

    return products[0];
  }

  static async create(data, userId, adminShopId) {
    const scopedShopId = this.ensureAdminScope(adminShopId);
    if (data.shop_id !== undefined && Number(data.shop_id) !== scopedShopId) {
      throw Object.assign(
        new Error("You can only create products for your own shop"),
        {
          statusCode: 403,
        },
      );
    }

    await this.ensureCategoryBelongsToShop(data.category_id, scopedShopId);

    let slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const normalizedImageUrl = (data.image_url || "").trim();
    const fallbackImageUrl = `https://source.unsplash.com/600x600/?${encodeURIComponent(slug || data.name || "product")}`;
    const finalImageUrl = normalizedImageUrl || fallbackImageUrl;

    await this.ensureUniqueNameAndImage({
      name: data.name,
      imageUrl: finalImageUrl,
      shopId: scopedShopId,
    });

    // Ensure unique slug
    const [existingSlugs] = await pool.query(
      "SELECT slug FROM products WHERE slug LIKE ? LIMIT 10",
      [`${slug}%`],
    );
    if (existingSlugs.some((r) => r.slug === slug)) {
      slug = `${slug}-${Date.now()}`;
    }

    const [result] = await pool.query(
      `
      INSERT INTO products (name, slug, description, price, image_url, stock, low_stock_threshold,
        availability_status, freshness, is_featured, shop_id, category_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      [
        data.name,
        slug,
        data.description || "",
        data.price,
        finalImageUrl,
        data.stock || 0,
        data.low_stock_threshold || 5,
        this.calcStatus(data.stock || 0, data.low_stock_threshold || 5),
        data.freshness || null,
        data.is_featured ? 1 : 0,
        scopedShopId,
        data.category_id || null,
      ],
    );

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values) VALUES (?, ?, ?, ?, ?)",
      [
        userId,
        "product_created",
        "product",
        result.insertId,
        JSON.stringify({ name: data.name, price: data.price }),
      ],
    );

    // Notification
    await pool.query(
      "INSERT INTO notifications (type, title, message, is_global, metadata) VALUES (?, ?, ?, 1, ?)",
      [
        "new_product",
        "New Product Added",
        `${data.name} is now available!`,
        JSON.stringify({ product_id: result.insertId, shop_id: scopedShopId }),
      ],
    );

    return this.getById(result.insertId);
  }

  static async update(id, data, userId, adminShopId) {
    const scopedShopId = this.ensureAdminScope(adminShopId);
    await this.assertProductInAdminShop(id, scopedShopId);

    const product = await this.getById(id);
    await this.ensureCategoryBelongsToShop(data.category_id, product.shop_id);

    if (data.name !== undefined || data.image_url !== undefined) {
      await this.ensureUniqueNameAndImage({
        name: data.name !== undefined ? data.name : product.name,
        imageUrl:
          data.image_url !== undefined
            ? (data.image_url || "").trim()
            : (product.image_url || "").trim(),
        shopId: product.shop_id,
        excludeProductId: id,
      });
    }

    const fields = [];
    const values = [];
    const oldValues = {};
    const newValues = {};

    const allowed = [
      "name",
      "description",
      "price",
      "image_url",
      "stock",
      "low_stock_threshold",
      "freshness",
      "is_featured",
      "is_trending",
      "category_id",
      "sort_order",
    ];

    for (const key of allowed) {
      if (data[key] !== undefined && data[key] !== product[key]) {
        fields.push(`${key} = ?`);
        values.push(data[key]);
        oldValues[key] = product[key];
        newValues[key] = data[key];
      }
    }

    if (fields.length === 0) return product;

    // Track price changes
    if (
      data.price !== undefined &&
      parseFloat(data.price) !== parseFloat(product.price)
    ) {
      fields.push("previous_price = ?");
      values.push(product.price);

      await pool.query(
        "INSERT INTO price_history (product_id, old_price, new_price, changed_by) VALUES (?, ?, ?, ?)",
        [id, product.price, data.price, userId],
      );

      // Price drop notification
      if (parseFloat(data.price) < parseFloat(product.price)) {
        await pool.query(
          "INSERT INTO notifications (type, title, message, is_global, metadata) VALUES (?, ?, ?, 1, ?)",
          [
            "price_drop",
            "Price Drop!",
            `${product.name} dropped from ₹${product.price} to ₹${data.price}`,
            JSON.stringify({
              product_id: id,
              old_price: product.price,
              new_price: data.price,
            }),
          ],
        );
      }
    }

    // Track stock changes
    if (data.stock !== undefined) {
      const newStock = parseInt(data.stock);
      const status = this.calcStatus(
        newStock,
        data.low_stock_threshold || product.low_stock_threshold,
      );
      fields.push("availability_status = ?");
      values.push(status);

      // Restock notification
      if (
        newStock > product.stock &&
        product.stock <= product.low_stock_threshold
      ) {
        await pool.query(
          "INSERT INTO notifications (type, title, message, is_global, metadata) VALUES (?, ?, ?, 1, ?)",
          [
            "restock",
            "Item Restocked!",
            `${product.name} has been restocked with ${newStock} units.`,
            JSON.stringify({ product_id: id, new_stock: newStock }),
          ],
        );
      }

      // Low stock warning
      if (
        newStock <= (data.low_stock_threshold || product.low_stock_threshold) &&
        newStock > 0
      ) {
        await pool.query(
          "INSERT INTO notifications (type, title, message, is_global, metadata) VALUES (?, ?, ?, 1, ?)",
          [
            "low_stock",
            "Low Stock Warning",
            `${product.name} is running low with only ${newStock} units left.`,
            JSON.stringify({ product_id: id, stock: newStock }),
          ],
        );
      }
    }

    values.push(id);
    await pool.query(
      `UPDATE products SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );

    // Determine audit action
    let action = "product_updated";
    if (
      data.price !== undefined &&
      parseFloat(data.price) !== parseFloat(product.price)
    )
      action = "price_changed";
    else if (data.stock !== undefined) action = "stock_changed";

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)",
      [
        userId,
        action,
        "product",
        id,
        JSON.stringify(oldValues),
        JSON.stringify(newValues),
      ],
    );

    return this.getById(id);
  }

  static async delete(id, userId, adminShopId) {
    const scopedShopId = this.ensureAdminScope(adminShopId);
    await this.assertProductInAdminShop(id, scopedShopId);

    const product = await this.getById(id);
    await pool.query("DELETE FROM products WHERE id = ?", [id]);

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values) VALUES (?, ?, ?, ?, ?)",
      [
        userId,
        "product_deleted",
        "product",
        id,
        JSON.stringify({ name: product.name }),
      ],
    );

    return product;
  }

  static async bulkUpdateStock(updates, userId, adminShopId) {
    const scopedShopId = this.ensureAdminScope(adminShopId);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const results = [];

      for (const { id, stock } of updates) {
        const [products] = await conn.query(
          "SELECT * FROM products WHERE id = ?",
          [id],
        );
        if (products.length === 0) continue;

        const product = products[0];
        if (product.shop_id !== scopedShopId) {
          throw Object.assign(
            new Error("You can only update stock for your own shop products"),
            {
              statusCode: 403,
            },
          );
        }
        const status = this.calcStatus(stock, product.low_stock_threshold);

        await conn.query(
          "UPDATE products SET stock = ?, availability_status = ? WHERE id = ?",
          [stock, status, id],
        );

        results.push({
          id,
          name: product.name,
          old_stock: product.stock,
          new_stock: stock,
          status,
        });
      }

      await conn.query(
        "INSERT INTO audit_logs (user_id, action, entity_type, new_values) VALUES (?, ?, ?, ?)",
        [
          userId,
          "bulk_update",
          "product",
          JSON.stringify({ updates: results }),
        ],
      );

      await conn.commit();
      return results;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async getPriceHistory(productId) {
    const [rows] = await pool.query(
      "SELECT ph.*, u.full_name as changed_by_name FROM price_history ph LEFT JOIN users u ON ph.changed_by = u.id WHERE ph.product_id = ? ORDER BY ph.changed_at DESC LIMIT 30",
      [productId],
    );
    return rows;
  }

  static async search(term) {
    const [results] = await pool.query(
      `
      SELECT p.id, p.name, p.slug, p.price, p.image_url, p.availability_status, p.stock,
             s.name as shop_name, s.slug as shop_slug, c.name as category_name
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?
      ORDER BY 
        CASE WHEN p.name LIKE ? THEN 0 ELSE 1 END,
        p.name ASC
      LIMIT 20
    `,
      [`%${term}%`, `%${term}%`, `%${term}%`, `${term}%`],
    );
    return results;
  }

  static calcStatus(stock, threshold) {
    if (stock <= 0) return "out_of_stock";
    if (stock <= threshold) return "low_stock";
    return "in_stock";
  }
}

module.exports = ProductService;
