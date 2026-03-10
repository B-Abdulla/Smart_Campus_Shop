const pool = require("../database/connection");

class CategoryService {
  static async getAll(filters = {}) {
    let query = `
      SELECT c.*, s.name as shop_name,
             (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count
      FROM categories c
      JOIN shops s ON c.shop_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.shop_id) {
      query += " AND c.shop_id = ?";
      params.push(filters.shop_id);
    }

    query += " ORDER BY s.name ASC, c.sort_order ASC, c.name ASC";

    const [rows] = await pool.query(query, params);
    return rows;
  }

  static async getById(id) {
    const [rows] = await pool.query(
      `SELECT c.*, s.name as shop_name,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count
       FROM categories c
       JOIN shops s ON c.shop_id = s.id
       WHERE c.id = ?`,
      [id],
    );
    if (rows.length === 0) {
      throw Object.assign(new Error("Category not found"), {
        statusCode: 404,
      });
    }
    return rows[0];
  }

  static async create(data, userId) {
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const [existing] = await pool.query(
      "SELECT id FROM categories WHERE slug = ? AND shop_id = ?",
      [slug, data.shop_id],
    );
    if (existing.length > 0) {
      throw Object.assign(
        new Error("A category with this name already exists in this shop"),
        { statusCode: 409 },
      );
    }

    const [result] = await pool.query(
      "INSERT INTO categories (name, slug, shop_id, sort_order) VALUES (?, ?, ?, ?)",
      [data.name, slug, data.shop_id, data.sort_order || 0],
    );

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values) VALUES (?, 'product_created', 'product', ?, ?)",
      [
        userId,
        result.insertId,
        JSON.stringify({
          action: "category_created",
          name: data.name,
          shop_id: data.shop_id,
        }),
      ],
    );

    return this.getById(result.insertId);
  }

  static async update(id, data, userId) {
    const cat = await this.getById(id);
    const fields = [];
    const values = [];

    if (data.name !== undefined) {
      fields.push("name = ?", "slug = ?");
      const slug = data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      values.push(data.name, slug);
    }
    if (data.sort_order !== undefined) {
      fields.push("sort_order = ?");
      values.push(data.sort_order);
    }

    if (fields.length === 0) return cat;

    values.push(id);
    await pool.query(
      `UPDATE categories SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values) VALUES (?, 'product_updated', 'product', ?, ?, ?)",
      [
        userId,
        id,
        JSON.stringify({ name: cat.name }),
        JSON.stringify({ action: "category_updated", ...data }),
      ],
    );

    return this.getById(id);
  }

  static async delete(id, userId) {
    const cat = await this.getById(id);

    // Set products in this category to NULL
    await pool.query(
      "UPDATE products SET category_id = NULL WHERE category_id = ?",
      [id],
    );
    await pool.query("DELETE FROM categories WHERE id = ?", [id]);

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values) VALUES (?, 'product_deleted', 'product', ?, ?)",
      [
        userId,
        id,
        JSON.stringify({ action: "category_deleted", name: cat.name }),
      ],
    );

    return cat;
  }
}

module.exports = CategoryService;
