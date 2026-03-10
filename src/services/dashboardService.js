const pool = require("../database/connection");

class DashboardService {
  static async getStats() {
    // Run all independent queries in parallel for performance
    const [
      [shopStats],
      [productStats],
      [recentActivity],
      [restockVelocity],
      [topProducts],
      [lowStockItems],
      [recentActivityItems],
    ] = await Promise.all([
      pool.query(`
        SELECT 
          COUNT(*) as total_shops,
          SUM(is_open = 1) as open_shops,
          SUM(is_open = 0) as closed_shops
        FROM shops
      `),
      pool.query(`
        SELECT 
          COUNT(*) as total_products,
          SUM(availability_status = 'in_stock') as in_stock,
          SUM(availability_status = 'low_stock') as low_stock,
          SUM(availability_status = 'out_of_stock') as out_of_stock,
          SUM(is_featured = 1) as featured,
          SUM(is_trending = 1) as trending
        FROM products
      `),
      pool.query(`
        SELECT COUNT(*) as recent_changes
        FROM audit_logs
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
      `),
      pool.query(`
        SELECT COUNT(*) as restocks_24h
        FROM audit_logs
        WHERE action = 'stock_changed' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
      `),
      pool.query(`
        SELECT p.id, p.name, p.image_url, p.price, p.stock, p.view_count, p.availability_status,
               s.name as shop_name
        FROM products p
        JOIN shops s ON p.shop_id = s.id
        ORDER BY p.view_count DESC
        LIMIT 5
      `),
      pool.query(`
        SELECT p.id, p.name, p.image_url, p.price, p.stock, p.low_stock_threshold,
               s.name as shop_name
        FROM products p
        JOIN shops s ON p.shop_id = s.id
        WHERE p.availability_status IN ('low_stock', 'out_of_stock')
        ORDER BY p.stock ASC
        LIMIT 10
      `),
      pool.query(`
        SELECT al.id, al.action, al.entity_type, al.entity_id, al.old_values, al.new_values,
               al.created_at, u.full_name as user_name
        FROM audit_logs al
        LEFT JOIN users u ON al.user_id = u.id
        ORDER BY al.created_at DESC
        LIMIT 15
      `),
    ]);

    return {
      shops: shopStats[0],
      products: productStats[0],
      recentChanges: recentActivity[0].recent_changes,
      restockVelocity: restockVelocity[0].restocks_24h,
      topProducts,
      lowStockItems,
      recentActivity: recentActivityItems,
    };
  }
}

module.exports = DashboardService;
