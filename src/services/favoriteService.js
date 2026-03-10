const pool = require("../database/connection");

class FavoriteService {
  static async getAll(userId) {
    const [favorites] = await pool.query(
      `
      SELECT f.id, f.created_at as favorited_at,
             p.id as product_id, p.name, p.slug, p.price, p.previous_price, p.image_url,
             p.stock, p.availability_status, p.is_featured,
             s.name as shop_name, s.slug as shop_slug, s.is_open as shop_is_open,
             c.name as category_name
      FROM favorites f
      JOIN products p ON f.product_id = p.id
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE f.user_id = ?
      ORDER BY f.created_at DESC
    `,
      [userId],
    );
    return favorites;
  }

  static async toggle(userId, productId) {
    const [existing] = await pool.query(
      "SELECT id FROM favorites WHERE user_id = ? AND product_id = ?",
      [userId, productId],
    );

    if (existing.length > 0) {
      await pool.query(
        "DELETE FROM favorites WHERE user_id = ? AND product_id = ?",
        [userId, productId],
      );
      return { favorited: false };
    } else {
      await pool.query(
        "INSERT INTO favorites (user_id, product_id) VALUES (?, ?)",
        [userId, productId],
      );
      return { favorited: true };
    }
  }

  static async check(userId, productIds) {
    if (!productIds || productIds.length === 0) return {};
    const placeholders = productIds.map(() => "?").join(",");
    const [rows] = await pool.query(
      `SELECT product_id FROM favorites WHERE user_id = ? AND product_id IN (${placeholders})`,
      [userId, ...productIds],
    );
    const map = {};
    rows.forEach((r) => {
      map[r.product_id] = true;
    });
    return map;
  }
}

module.exports = FavoriteService;
