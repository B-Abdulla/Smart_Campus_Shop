const pool = require("../database/connection");

class PriceCompareService {
  /**
   * Find the same product (by name similarity) across multiple shops
   * and return them grouped for comparison.
   */
  static async compare(productName) {
    const term = `%${productName}%`;
    const [rows] = await pool.query(
      `
      SELECT p.id, p.name, p.slug, p.price, p.previous_price, p.stock,
             p.availability_status, p.image_url, p.freshness, p.is_featured,
             s.id as shop_id, s.name as shop_name, s.slug as shop_slug, s.is_open,
             c.name as category_name
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.name LIKE ?
      ORDER BY p.price ASC
    `,
      [term],
    );
    return rows;
  }

  /**
   * Get cross-shop price comparison for ALL products that exist
   * in more than one shop (matched by exact name).
   */
  static async crossShopOverview() {
    const [rows] = await pool.query(`
      SELECT p.name, 
             MIN(p.price) as min_price,
             MAX(p.price) as max_price,
             ROUND(MAX(p.price) - MIN(p.price), 2) as savings,
             COUNT(DISTINCT p.shop_id) as shop_count,
             GROUP_CONCAT(DISTINCT s.name ORDER BY p.price SEPARATOR ', ') as available_at
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      GROUP BY p.name
      HAVING shop_count > 1
      ORDER BY savings DESC
      LIMIT 30
    `);
    return rows;
  }

  /**
   * Compare specific products side-by-side given their IDs.
   */
  static async compareSideBySide(productIds) {
    if (!productIds.length) return [];
    const placeholders = productIds.map(() => "?").join(",");
    const [rows] = await pool.query(
      `
      SELECT p.*, s.name as shop_name, s.is_open as shop_is_open,
             c.name as category_name
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id IN (${placeholders})
      ORDER BY p.price ASC
    `,
      productIds,
    );
    return rows;
  }
}

module.exports = PriceCompareService;
