const pool = require("../database/connection");

class ShopService {
  static ensureAdminOwnsShop(targetShopId, adminShopId) {
    const scopedShopId = Number(adminShopId);
    if (!scopedShopId) {
      throw Object.assign(
        new Error("Admin account is not assigned to a shop"),
        {
          statusCode: 403,
        },
      );
    }
    if (Number(targetShopId) !== scopedShopId) {
      throw Object.assign(new Error("You can only manage your own shop"), {
        statusCode: 403,
      });
    }
  }

  static async getAll() {
    const [shops] = await pool.query(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as total_products,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'in_stock') as in_stock_count,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'low_stock') as low_stock_count,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'out_of_stock') as out_of_stock_count
      FROM shops s
      ORDER BY s.sort_order ASC
    `);
    return shops;
  }

  static async getById(id) {
    const [shops] = await pool.query(
      `
      SELECT s.*,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as total_products,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'in_stock') as in_stock_count,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'low_stock') as low_stock_count
      FROM shops s WHERE s.id = ?
    `,
      [id],
    );
    if (shops.length === 0) {
      throw Object.assign(new Error("Shop not found"), { statusCode: 404 });
    }
    return shops[0];
  }

  static async getBySlug(slug) {
    const [shops] = await pool.query(
      `
      SELECT s.*,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as total_products,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'in_stock') as in_stock_count,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'low_stock') as low_stock_count
      FROM shops s WHERE s.slug = ?
    `,
      [slug],
    );
    if (shops.length === 0) {
      throw Object.assign(new Error("Shop not found"), { statusCode: 404 });
    }
    return shops[0];
  }

  static async toggleStatus(id, userId, adminShopId) {
    this.ensureAdminOwnsShop(id, adminShopId);
    const shop = await this.getById(id);
    const newStatus = shop.is_open ? 0 : 1;
    await pool.query("UPDATE shops SET is_open = ? WHERE id = ?", [
      newStatus,
      id,
    ]);

    // Audit log
    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)",
      [
        userId,
        newStatus ? "shop_opened" : "shop_closed",
        "shop",
        id,
        JSON.stringify({ is_open: shop.is_open }),
        JSON.stringify({ is_open: newStatus }),
      ],
    );

    // Create notification
    await pool.query(
      "INSERT INTO notifications (type, title, message, is_global, metadata) VALUES (?, ?, ?, 1, ?)",
      [
        newStatus ? "shop_opened" : "shop_closed",
        newStatus ? `${shop.name} is Now Open` : `${shop.name} is Now Closed`,
        newStatus
          ? `${shop.name} has opened and is ready for business!`
          : `${shop.name} has closed for now.`,
        JSON.stringify({ shop_id: id }),
      ],
    );

    return { ...shop, is_open: newStatus };
  }

  static async update(id, data, userId, adminShopId) {
    this.ensureAdminOwnsShop(id, adminShopId);
    const shop = await this.getById(id);
    const fields = [];
    const values = [];
    const allowed = [
      "name",
      "description",
      "image_url",
      "cover_image_url",
      "opening_time",
      "closing_time",
      "auto_status",
      "sort_order",
    ];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    }

    if (fields.length === 0) return shop;

    values.push(id);
    await pool.query(
      `UPDATE shops SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );

    // Only log changed fields
    const changedOld = {};
    const changedNew = {};
    for (const key of allowed) {
      if (data[key] !== undefined && data[key] !== shop[key]) {
        changedOld[key] = shop[key];
        changedNew[key] = data[key];
      }
    }

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)",
      [
        userId,
        "shop_updated",
        "shop",
        id,
        JSON.stringify(changedOld),
        JSON.stringify(changedNew),
      ],
    );

    return this.getById(id);
  }

  static async getCategories(shopId) {
    const [categories] = await pool.query(
      "SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count FROM categories c WHERE c.shop_id = ? ORDER BY c.sort_order",
      [shopId],
    );
    return categories;
  }
}

module.exports = ShopService;
